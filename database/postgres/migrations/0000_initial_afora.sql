CREATE SCHEMA afora;
--> statement-breakpoint

CREATE SCHEMA migration;
--> statement-breakpoint

REVOKE ALL ON SCHEMA migration FROM PUBLIC;
--> statement-breakpoint

CREATE TABLE afora.storage_objects (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    source_bucket text,
    source_key text,
    source_generation text,
    content_type text,
    size_bytes bigint NOT NULL CHECK (size_bytes >= 0),
    sha256 text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
    backup_path text,
    destination_bucket text,
    destination_key text,
    created_at timestamptz DEFAULT now(),
    UNIQUE (source_bucket, source_key, source_generation),
    UNIQUE (destination_bucket, destination_key),
    CHECK (num_nonnulls(source_bucket, source_key, source_generation, backup_path) IN (0, 4)),
    CHECK (num_nonnulls(destination_bucket, destination_key) IN (0, 2)),
    CHECK (source_bucket IS NOT NULL OR destination_bucket IS NOT NULL)
);
--> statement-breakpoint

CREATE TABLE afora.users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    legacy_document_id text UNIQUE,
    email text UNIQUE CHECK (email = lower(btrim(email)) AND email LIKE '%@%'),
    display_name text,
    avatar_url text,
    avatar_object_id uuid REFERENCES afora.storage_objects(id),
    gender text,
    demographic text,
    profile_state text NOT NULL DEFAULT 'profile' CHECK (profile_state IN ('profile', 'reference_only', 'unlinked_legacy')),
    allow_matching boolean NOT NULL DEFAULT true,
    allow_task_assignment boolean NOT NULL DEFAULT true,
    allow_group_evaluation boolean NOT NULL DEFAULT true,
    animations_enabled boolean NOT NULL DEFAULT true,
    matching_preference_updated_at timestamptz,
    task_assignment_preference_updated_at timestamptz,
    group_evaluation_preference_updated_at timestamptz,
    animation_preference_updated_at timestamptz,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),
    CHECK (profile_state = 'unlinked_legacy' OR email IS NOT NULL)
);
--> statement-breakpoint

CREATE TABLE afora.auth_identities (
    provider text NOT NULL,
    provider_subject text NOT NULL,
    user_id uuid NOT NULL REFERENCES afora.users(id),
    PRIMARY KEY (provider, provider_subject),
    UNIQUE (user_id, provider)
);
--> statement-breakpoint

CREATE TABLE afora.auth_recovery_codes (
    user_id uuid PRIMARY KEY REFERENCES afora.users(id),
    code_hash text NOT NULL,
    hash_scheme text NOT NULL,
    issued_at timestamptz,
    used_at timestamptz,
    revoked_at timestamptz
);
--> statement-breakpoint

CREATE TABLE afora.user_contacts (
    user_id uuid PRIMARY KEY REFERENCES afora.users(id),
    phone text,
    phone_verified boolean,
    backup_phones text[],
    notification_preference text CHECK (notification_preference IN ('email', 'phone', 'both')),
    notification_permission_granted boolean
);
--> statement-breakpoint

CREATE TABLE afora.user_onboarding (
    user_id uuid PRIMARY KEY REFERENCES afora.users(id),
    soft_skills text[],
    target_industries text[],
    aspirations text,
    legacy_responses text[]
);
--> statement-breakpoint

CREATE TABLE afora.groups (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    legacy_document_id text UNIQUE,
    title text NOT NULL,
    description text NOT NULL DEFAULT '',
    background_url text,
    background_object_id uuid REFERENCES afora.storage_objects(id),
    created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint

CREATE TABLE afora.group_memberships (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id uuid NOT NULL REFERENCES afora.groups(id),
    user_id uuid NOT NULL REFERENCES afora.users(id),
    role text NOT NULL CHECK (role IN ('admin', 'member')),
    joined_at timestamptz,
    hard_skills text,
    communication_style text,
    team_preferences text,
    extreme_preferences text,
    availability_text text,
    availability jsonb,
    UNIQUE (group_id, user_id),
    UNIQUE (id, group_id)
);
--> statement-breakpoint

CREATE TABLE afora.teams (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    legacy_document_id text UNIQUE,
    group_id uuid NOT NULL REFERENCES afora.groups(id),
    title text NOT NULL,
    description text,
    team_type text,
    team_size integer CHECK (team_size > 0),
    charter_answers text[],
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (id, group_id)
);
--> statement-breakpoint

CREATE TABLE afora.team_assignments (
    team_id uuid NOT NULL,
    group_id uuid NOT NULL,
    membership_id uuid NOT NULL,
    PRIMARY KEY (team_id, membership_id),
    FOREIGN KEY (team_id, group_id) REFERENCES afora.teams(id, group_id),
    FOREIGN KEY (membership_id, group_id) REFERENCES afora.group_memberships(id, group_id)
);
--> statement-breakpoint

CREATE TABLE afora.stages (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    legacy_document_path text UNIQUE,
    team_id uuid NOT NULL REFERENCES afora.teams(id),
    title text,
    position integer CHECK (position >= 0),
    source_missing boolean NOT NULL DEFAULT false,
    created_at timestamptz DEFAULT now(),
    CHECK (source_missing OR (title IS NOT NULL AND position IS NOT NULL)),
    UNIQUE (team_id, position)
);
--> statement-breakpoint

CREATE TABLE afora.tasks (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    legacy_document_path text UNIQUE,
    stage_id uuid NOT NULL REFERENCES afora.stages(id),
    title text NOT NULL,
    description text NOT NULL DEFAULT '',
    position integer NOT NULL CHECK (position >= 0),
    assignee_id uuid REFERENCES afora.users(id),
    assignment_reason text,
    status text NOT NULL CHECK (status IN ('available', 'assigned', 'in_progress', 'completed', 'overdue')),
    progress integer NOT NULL CHECK (progress BETWEEN 0 AND 100),
    points integer NOT NULL CHECK (points >= 0),
    soft_deadline date,
    hard_deadline date,
    assigned_at timestamptz,
    completed_at timestamptz,
    can_be_reassigned boolean NOT NULL DEFAULT true,
    auto_dropped_at timestamptz,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),
    UNIQUE (stage_id, position),
    CHECK ((status = 'completed') = (progress = 100)),
    CHECK (status <> 'available' OR (assignee_id IS NULL AND assigned_at IS NULL AND progress = 0)),
    CHECK (status NOT IN ('assigned', 'in_progress', 'overdue') OR assignee_id IS NOT NULL),
    CHECK (soft_deadline IS NULL OR hard_deadline IS NULL OR soft_deadline <= hard_deadline)
);
--> statement-breakpoint

CREATE TABLE afora.task_comments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    legacy_document_path text UNIQUE,
    task_id uuid NOT NULL REFERENCES afora.tasks(id),
    author_id uuid REFERENCES afora.users(id),
    visibility text NOT NULL CHECK (visibility IN ('public', 'private')),
    message text NOT NULL,
    posted_at timestamptz NOT NULL
);
--> statement-breakpoint

CREATE TABLE afora.task_submissions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    legacy_document_path text UNIQUE,
    task_id uuid NOT NULL REFERENCES afora.tasks(id),
    author_id uuid REFERENCES afora.users(id),
    content text NOT NULL,
    submitted_at timestamptz NOT NULL
);
--> statement-breakpoint

CREATE TABLE afora.task_attachments (
    storage_object_id uuid PRIMARY KEY REFERENCES afora.storage_objects(id),
    task_id uuid NOT NULL REFERENCES afora.tasks(id),
    uploader_id uuid REFERENCES afora.users(id),
    filename text NOT NULL,
    uploaded_at timestamptz
);
--> statement-breakpoint

CREATE TABLE afora.team_analyses (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    team_id uuid NOT NULL REFERENCES afora.teams(id),
    storage_object_id uuid UNIQUE REFERENCES afora.storage_objects(id),
    payload jsonb NOT NULL,
    analyzed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint

CREATE TABLE afora.team_compatibility_scores (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id uuid NOT NULL REFERENCES afora.groups(id),
    team_id uuid,
    user_id uuid NOT NULL REFERENCES afora.users(id),
    communication_score numeric NOT NULL CHECK (communication_score BETWEEN 0 AND 100),
    collaboration_score numeric NOT NULL CHECK (collaboration_score BETWEEN 0 AND 100),
    technical_score numeric NOT NULL CHECK (technical_score BETWEEN 0 AND 100),
    leadership_score numeric NOT NULL CHECK (leadership_score BETWEEN 0 AND 100),
    overall_score numeric NOT NULL CHECK (overall_score BETWEEN 0 AND 100),
    measured_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (team_id, group_id) REFERENCES afora.teams(id, group_id)
);
--> statement-breakpoint

CREATE TABLE afora.notifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    legacy_document_path text UNIQUE,
    user_id uuid NOT NULL REFERENCES afora.users(id),
    type text NOT NULL,
    title text NOT NULL,
    description text NOT NULL,
    link text,
    is_read boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint

CREATE TABLE afora.job_runs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    legacy_document_path text UNIQUE,
    function_name text NOT NULL,
    executed_at timestamptz NOT NULL,
    executed_by text,
    status text NOT NULL,
    tasks_processed integer CHECK (tasks_processed >= 0),
    task_details jsonb,
    error text
);
--> statement-breakpoint

CREATE TABLE migration.source_documents (
    path text PRIMARY KEY,
    source_exists boolean NOT NULL,
    disposition text NOT NULL CHECK (disposition IN ('normalized', 'mirror', 'archived', 'recovered_parent')),
    raw_document jsonb NOT NULL
);
--> statement-breakpoint

CREATE TABLE migration.issues (
    id uuid PRIMARY KEY,
    code text NOT NULL,
    action text NOT NULL CHECK (action IN ('corrected', 'archived', 'review', 'retained')),
    source_path text REFERENCES migration.source_documents(path),
    storage_object_id uuid REFERENCES afora.storage_objects(id),
    detail jsonb NOT NULL
);
--> statement-breakpoint

CREATE TABLE migration.legacy_scores (
    source_path text PRIMARY KEY REFERENCES migration.source_documents(path),
    legacy_project_id text NOT NULL,
    team_id uuid REFERENCES afora.teams(id),
    user_id uuid REFERENCES afora.users(id),
    total_points integer,
    tasks_completed integer,
    tasks_assigned integer,
    streak integer,
    average_completion_time numeric,
    last_updated timestamptz
);
--> statement-breakpoint

CREATE TABLE migration.historical_team_analyses (
    storage_object_id uuid PRIMARY KEY REFERENCES afora.storage_objects(id),
    legacy_project_id text NOT NULL,
    payload jsonb NOT NULL,
    evidence jsonb NOT NULL
);
--> statement-breakpoint

CREATE INDEX group_memberships_user_idx ON afora.group_memberships(user_id);
--> statement-breakpoint

CREATE INDEX teams_group_idx ON afora.teams(group_id);
--> statement-breakpoint

CREATE INDEX team_assignments_member_idx ON afora.team_assignments(membership_id);
--> statement-breakpoint

CREATE INDEX tasks_assignee_idx ON afora.tasks(assignee_id, status);
--> statement-breakpoint

CREATE INDEX tasks_deadline_idx ON afora.tasks(soft_deadline) WHERE status IN ('assigned', 'in_progress');
--> statement-breakpoint

CREATE INDEX comments_task_idx ON afora.task_comments(task_id, posted_at);
--> statement-breakpoint

CREATE INDEX submissions_task_idx ON afora.task_submissions(task_id, submitted_at);
--> statement-breakpoint

CREATE INDEX attachments_task_idx ON afora.task_attachments(task_id);
--> statement-breakpoint

CREATE INDEX analyses_team_idx ON afora.team_analyses(team_id, analyzed_at DESC);
--> statement-breakpoint

CREATE INDEX compatibility_group_team_idx ON afora.team_compatibility_scores(group_id, team_id, measured_at DESC);
--> statement-breakpoint

CREATE INDEX notifications_user_idx ON afora.notifications(user_id, created_at DESC);
--> statement-breakpoint

CREATE VIEW afora.team_memberships AS
SELECT a.team_id, a.group_id, a.membership_id, m.user_id, m.role AS group_role
FROM afora.team_assignments a
JOIN afora.group_memberships m ON m.id = a.membership_id;
--> statement-breakpoint

CREATE VIEW afora.group_membership_status AS
SELECT m.*, coalesce(a.team_count, 0) AS team_count,
       CASE WHEN a.team_count > 0 THEN 'assigned' ELSE 'pending_assignment' END AS assignment_status
FROM afora.group_memberships m
LEFT JOIN (
    SELECT membership_id, count(*)::integer AS team_count
    FROM afora.team_assignments GROUP BY membership_id
) a ON a.membership_id = m.id;
--> statement-breakpoint

CREATE VIEW afora.group_participants AS
SELECT * FROM afora.group_membership_status WHERE team_count > 0;
--> statement-breakpoint

CREATE VIEW afora.active_stages AS SELECT * FROM afora.stages WHERE NOT source_missing;
--> statement-breakpoint

CREATE VIEW afora.active_tasks AS
SELECT t.* FROM afora.tasks t JOIN afora.active_stages s ON s.id = t.stage_id;
--> statement-breakpoint

CREATE VIEW afora.stage_progress AS
SELECT s.id AS stage_id, count(t.id)::integer AS total_tasks,
       count(t.id) FILTER (WHERE t.status = 'completed')::integer AS tasks_completed
FROM afora.active_stages s LEFT JOIN afora.active_tasks t ON t.stage_id = s.id
GROUP BY s.id;
--> statement-breakpoint

CREATE VIEW afora.team_leaderboard AS
WITH tasks_by_team AS (
    SELECT t.*, s.team_id FROM afora.active_tasks t JOIN afora.active_stages s ON s.id = t.stage_id
), score AS (
    SELECT team_id, assignee_id AS user_id,
           coalesce(sum(points) FILTER (WHERE status = 'completed'), 0)::bigint AS total_points,
           count(*) FILTER (WHERE status = 'completed')::integer AS tasks_completed,
           count(*)::integer AS tasks_assigned,
           avg(extract(epoch FROM (completed_at - assigned_at)) / 3600)
               FILTER (WHERE status = 'completed' AND completed_at >= assigned_at) AS average_completion_hours
    FROM tasks_by_team WHERE assignee_id IS NOT NULL GROUP BY team_id, assignee_id
), completed_days AS (
    SELECT DISTINCT team_id, assignee_id AS user_id, (completed_at AT TIME ZONE 'UTC')::date AS day
    FROM tasks_by_team WHERE status = 'completed' AND completed_at IS NOT NULL AND assignee_id IS NOT NULL
), ranked_days AS (
    SELECT *, day + (row_number() OVER (PARTITION BY team_id, user_id ORDER BY day DESC))::integer AS group_key
    FROM completed_days
), recent_streak AS (
    SELECT team_id, user_id, count(*)::integer AS streak
    FROM ranked_days
    GROUP BY team_id, user_id, group_key
    HAVING max(day) BETWEEN (now() AT TIME ZONE 'UTC')::date - 1 AND (now() AT TIME ZONE 'UTC')::date
)
SELECT m.team_id, m.user_id, coalesce(s.total_points, 0) AS total_points,
       coalesce(s.tasks_completed, 0) AS tasks_completed,
       coalesce(s.tasks_assigned, 0) AS tasks_assigned, s.average_completion_hours,
       coalesce(r.streak, 0) AS streak
FROM afora.team_memberships m LEFT JOIN score s USING (team_id, user_id)
LEFT JOIN recent_streak r USING (team_id, user_id);
