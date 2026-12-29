import {
  pgSchema,
  unique,
  uniqueIndex,
  check,
  uuid,
  text,
  bigint,
  timestamp,
  foreignKey,
  boolean,
  index,
  jsonb,
  integer,
  date,
  numeric,
  primaryKey,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const afora = pgSchema("afora");
export const migration = pgSchema("migration");

export const storageObjects = afora.table(
  "storage_objects",
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    sourceBucket: text("source_bucket"),
    sourceKey: text("source_key"),
    sourceGeneration: text("source_generation"),
    contentType: text("content_type"),
    // You can use { mode: "bigint" } if numbers are exceeding js number limitations
    sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
    sha256: text().notNull(),
    backupPath: text("backup_path"),
    destinationBucket: text("destination_bucket"),
    destinationKey: text("destination_key"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).defaultNow(),
  },
  (table) => [
    unique("storage_objects_source_bucket_source_key_source_generation_key").on(
      table.sourceBucket,
      table.sourceKey,
      table.sourceGeneration
    ),
    unique("storage_objects_destination_bucket_destination_key_key").on(
      table.destinationBucket,
      table.destinationKey
    ),
    check("storage_objects_size_bytes_check", sql`size_bytes >= 0`),
    check("storage_objects_sha256_check", sql`sha256 ~ '^[0-9a-f]{64}$'::text`),
    check(
      "storage_objects_check",
      sql`num_nonnulls(source_bucket, source_key, source_generation, backup_path) = ANY (ARRAY[0, 4])`
    ),
    check(
      "storage_objects_check1",
      sql`num_nonnulls(destination_bucket, destination_key) = ANY (ARRAY[0, 2])`
    ),
    check(
      "storage_objects_check2",
      sql`(source_bucket IS NOT NULL) OR (destination_bucket IS NOT NULL)`
    ),
  ]
);

export const users = afora.table(
  "users",
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    legacyDocumentId: text("legacy_document_id"),
    email: text(),
    displayName: text("display_name"),
    avatarUrl: text("avatar_url"),
    avatarObjectId: uuid("avatar_object_id"),
    mascotConfig: jsonb("mascot_config").$type<import("@/lib/mascot").MascotConfig>(),
    gender: text(),
    demographic: text(),
    portfolioUrl: text("portfolio_url"),
    profileState: text("profile_state")
      .$type<"profile" | "reference_only" | "unlinked_legacy">()
      .default("profile")
      .notNull(),
    allowMatching: boolean("allow_matching").default(true).notNull(),
    allowTaskAssignment: boolean("allow_task_assignment").default(true).notNull(),
    allowGroupEvaluation: boolean("allow_group_evaluation").default(true).notNull(),
    animationsEnabled: boolean("animations_enabled").default(true).notNull(),
    matchingPreferenceUpdatedAt: timestamp("matching_preference_updated_at", {
      withTimezone: true,
      mode: "string",
    }),
    taskAssignmentPreferenceUpdatedAt: timestamp("task_assignment_preference_updated_at", {
      withTimezone: true,
      mode: "string",
    }),
    groupEvaluationPreferenceUpdatedAt: timestamp("group_evaluation_preference_updated_at", {
      withTimezone: true,
      mode: "string",
    }),
    animationPreferenceUpdatedAt: timestamp("animation_preference_updated_at", {
      withTimezone: true,
      mode: "string",
    }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }).defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.avatarObjectId],
      foreignColumns: [storageObjects.id],
      name: "users_avatar_object_id_fkey",
    }),
    unique("users_legacy_document_id_key").on(table.legacyDocumentId),
    unique("users_email_key").on(table.email),
    check("users_email_check", sql`(email = lower(btrim(email))) AND (email ~~ '%@%'::text)`),
    check(
      "users_profile_state_check",
      sql`profile_state = ANY (ARRAY['profile'::text, 'reference_only'::text, 'unlinked_legacy'::text])`
    ),
    check("users_check", sql`(profile_state = 'unlinked_legacy'::text) OR (email IS NOT NULL)`),
  ]
);

export const userWorkspacePreferences = afora.table("user_workspace_preferences", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  preferences: jsonb("preferences")
    .$type<import("@/lib/workspace-preferences").WorkspacePreferencePatch>()
    .default({})
    .notNull(),
});

export const authRecoveryCodes = afora.table(
  "auth_recovery_codes",
  {
    userId: uuid("user_id").primaryKey().notNull(),
    codeHash: text("code_hash").notNull(),
    hashScheme: text("hash_scheme").notNull(),
    issuedAt: timestamp("issued_at", { withTimezone: true, mode: "string" }),
    usedAt: timestamp("used_at", { withTimezone: true, mode: "string" }),
    revokedAt: timestamp("revoked_at", { withTimezone: true, mode: "string" }),
    failedAttempts: integer("failed_attempts").default(0).notNull(),
    attemptWindowStartedAt: timestamp("attempt_window_started_at", {
      withTimezone: true,
      mode: "string",
    }),
  },
  (table) => [
    foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: "auth_recovery_codes_user_id_fkey",
    }),
    uniqueIndex("auth_recovery_codes_sha256_idx")
      .on(table.codeHash)
      .where(sql`hash_scheme = 'sha256'`),
  ]
);

export const userContacts = afora.table(
  "user_contacts",
  {
    userId: uuid("user_id").primaryKey().notNull(),
    phone: text(),
    phoneVerified: boolean("phone_verified"),
    backupPhones: text("backup_phones").array(),
    notificationPreference: text("notification_preference").$type<"email" | "phone" | "both">(),
    notificationPermissionGranted: boolean("notification_permission_granted"),
  },
  (table) => [
    foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: "user_contacts_user_id_fkey",
    }),
    check(
      "user_contacts_notification_preference_check",
      sql`notification_preference = ANY (ARRAY['email'::text, 'phone'::text, 'both'::text])`
    ),
  ]
);

export const userOnboarding = afora.table(
  "user_onboarding",
  {
    userId: uuid("user_id").primaryKey().notNull(),
    softSkills: text("soft_skills").array(),
    targetIndustries: text("target_industries").array(),
    aspirations: text(),
    legacyResponses: text("legacy_responses").array(),
  },
  (table) => [
    foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: "user_onboarding_user_id_fkey",
    }),
  ]
);

export const groups = afora.table(
  "groups",
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    legacyDocumentId: text("legacy_document_id"),
    title: text().notNull(),
    description: text().default("").notNull(),
    backgroundUrl: text("background_url"),
    backgroundObjectId: uuid("background_object_id"),
    allowMemberTeamCreation: boolean("allow_member_team_creation").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.backgroundObjectId],
      foreignColumns: [storageObjects.id],
      name: "groups_background_object_id_fkey",
    }),
    unique("groups_legacy_document_id_key").on(table.legacyDocumentId),
  ]
);

export const groupMemberships = afora.table(
  "group_memberships",
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    groupId: uuid("group_id").notNull(),
    userId: uuid("user_id").notNull(),
    role: text().$type<"admin" | "member">().notNull(),
    starred: boolean().default(false).notNull(),
    joinedAt: timestamp("joined_at", { withTimezone: true, mode: "string" }),
    hardSkills: text("hard_skills"),
    communicationStyle: text("communication_style"),
    teamPreferences: text("team_preferences"),
    extremePreferences: text("extreme_preferences"),
    availabilityText: text("availability_text"),
    availability: jsonb(),
  },
  (table) => [
    index("group_memberships_user_idx").using("btree", table.userId.asc().nullsLast()),
    foreignKey({
      columns: [table.groupId],
      foreignColumns: [groups.id],
      name: "group_memberships_group_id_fkey",
    }),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: "group_memberships_user_id_fkey",
    }),
    unique("group_memberships_id_group_id_key").on(table.id, table.groupId),
    unique("group_memberships_group_id_user_id_key").on(table.groupId, table.userId),
    check("group_memberships_role_check", sql`role = ANY (ARRAY['admin'::text, 'member'::text])`),
  ]
);

export const teams = afora.table(
  "teams",
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    legacyDocumentId: text("legacy_document_id"),
    groupId: uuid("group_id").notNull(),
    title: text().notNull(),
    description: text(),
    teamType: text("team_type"),
    teamSize: integer("team_size"),
    charterAnswers: text("charter_answers").array(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("teams_group_idx").using("btree", table.groupId.asc().nullsLast()),
    foreignKey({
      columns: [table.groupId],
      foreignColumns: [groups.id],
      name: "teams_group_id_fkey",
    }),
    unique("teams_id_group_id_key").on(table.id, table.groupId),
    unique("teams_legacy_document_id_key").on(table.legacyDocumentId),
    check("teams_team_size_check", sql`team_size > 0`),
  ]
);

export const stages = afora.table(
  "stages",
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    legacyDocumentPath: text("legacy_document_path"),
    teamId: uuid("team_id").notNull(),
    title: text(),
    position: integer(),
    sourceMissing: boolean("source_missing").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.teamId],
      foreignColumns: [teams.id],
      name: "stages_team_id_fkey",
    }),
    unique("stages_legacy_document_path_key").on(table.legacyDocumentPath),
    unique("stages_team_id_position_key").on(table.teamId, table.position),
    check("stages_position_check", sql`"position" >= 0`),
    check(
      "stages_check",
      sql`source_missing OR ((title IS NOT NULL) AND ("position" IS NOT NULL))`
    ),
  ]
);

export const tasks = afora.table(
  "tasks",
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    legacyDocumentPath: text("legacy_document_path"),
    stageId: uuid("stage_id").notNull(),
    title: text().notNull(),
    description: text().default("").notNull(),
    position: integer().notNull(),
    assigneeId: uuid("assignee_id"),
    assignmentReason: text("assignment_reason"),
    status: text()
      .$type<"available" | "assigned" | "in_progress" | "completed" | "overdue">()
      .notNull(),
    progress: integer().notNull(),
    points: integer().notNull(),
    softDeadline: date("soft_deadline"),
    hardDeadline: date("hard_deadline"),
    assignedAt: timestamp("assigned_at", { withTimezone: true, mode: "string" }),
    completedAt: timestamp("completed_at", { withTimezone: true, mode: "string" }),
    canBeReassigned: boolean("can_be_reassigned").default(true).notNull(),
    autoDroppedAt: timestamp("auto_dropped_at", { withTimezone: true, mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }).defaultNow(),
  },
  (table) => [
    index("tasks_assignee_idx").using(
      "btree",
      table.assigneeId.asc().nullsLast(),
      table.status.asc().nullsLast()
    ),
    index("tasks_deadline_idx")
      .using("btree", table.softDeadline.asc().nullsLast())
      .where(sql`(status = ANY (ARRAY['assigned'::text, 'in_progress'::text]))`),
    foreignKey({
      columns: [table.stageId],
      foreignColumns: [stages.id],
      name: "tasks_stage_id_fkey",
    }),
    foreignKey({
      columns: [table.assigneeId],
      foreignColumns: [users.id],
      name: "tasks_assignee_id_fkey",
    }),
    unique("tasks_legacy_document_path_key").on(table.legacyDocumentPath),
    unique("tasks_stage_id_position_key").on(table.stageId, table.position),
    check("tasks_position_check", sql`"position" >= 0`),
    check(
      "tasks_status_check",
      sql`status = ANY (ARRAY['available'::text, 'assigned'::text, 'in_progress'::text, 'completed'::text, 'overdue'::text])`
    ),
    check("tasks_progress_check", sql`(progress >= 0) AND (progress <= 100)`),
    check("tasks_points_check", sql`points >= 0`),
    check("tasks_check", sql`(status = 'completed'::text) = (progress = 100)`),
    check(
      "tasks_check1",
      sql`(status <> 'available'::text) OR ((assignee_id IS NULL) AND (assigned_at IS NULL) AND (progress = 0))`
    ),
    check(
      "tasks_check2",
      sql`(status <> ALL (ARRAY['assigned'::text, 'in_progress'::text, 'overdue'::text])) OR (assignee_id IS NOT NULL)`
    ),
    check(
      "tasks_check3",
      sql`(soft_deadline IS NULL) OR (hard_deadline IS NULL) OR (soft_deadline <= hard_deadline)`
    ),
  ]
);

export const taskComments = afora.table(
  "task_comments",
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    legacyDocumentPath: text("legacy_document_path"),
    taskId: uuid("task_id").notNull(),
    authorId: uuid("author_id"),
    visibility: text().$type<"public" | "private">().notNull(),
    message: text().notNull(),
    postedAt: timestamp("posted_at", { withTimezone: true, mode: "string" }).notNull(),
  },
  (table) => [
    index("comments_task_idx").using(
      "btree",
      table.taskId.asc().nullsLast(),
      table.postedAt.asc().nullsLast()
    ),
    foreignKey({
      columns: [table.taskId],
      foreignColumns: [tasks.id],
      name: "task_comments_task_id_fkey",
    }),
    foreignKey({
      columns: [table.authorId],
      foreignColumns: [users.id],
      name: "task_comments_author_id_fkey",
    }),
    unique("task_comments_legacy_document_path_key").on(table.legacyDocumentPath),
    check(
      "task_comments_visibility_check",
      sql`visibility = ANY (ARRAY['public'::text, 'private'::text])`
    ),
  ]
);

export const taskSubmissions = afora.table(
  "task_submissions",
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    legacyDocumentPath: text("legacy_document_path"),
    taskId: uuid("task_id").notNull(),
    authorId: uuid("author_id"),
    content: text().notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true, mode: "string" }).notNull(),
  },
  (table) => [
    index("submissions_task_idx").using(
      "btree",
      table.taskId.asc().nullsLast(),
      table.submittedAt.asc().nullsLast()
    ),
    foreignKey({
      columns: [table.taskId],
      foreignColumns: [tasks.id],
      name: "task_submissions_task_id_fkey",
    }),
    foreignKey({
      columns: [table.authorId],
      foreignColumns: [users.id],
      name: "task_submissions_author_id_fkey",
    }),
    unique("task_submissions_legacy_document_path_key").on(table.legacyDocumentPath),
  ]
);

export const taskAttachments = afora.table(
  "task_attachments",
  {
    storageObjectId: uuid("storage_object_id").primaryKey().notNull(),
    taskId: uuid("task_id").notNull(),
    uploaderId: uuid("uploader_id"),
    filename: text().notNull(),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true, mode: "string" }),
  },
  (table) => [
    index("attachments_task_idx").using("btree", table.taskId.asc().nullsLast()),
    foreignKey({
      columns: [table.storageObjectId],
      foreignColumns: [storageObjects.id],
      name: "task_attachments_storage_object_id_fkey",
    }),
    foreignKey({
      columns: [table.taskId],
      foreignColumns: [tasks.id],
      name: "task_attachments_task_id_fkey",
    }),
    foreignKey({
      columns: [table.uploaderId],
      foreignColumns: [users.id],
      name: "task_attachments_uploader_id_fkey",
    }),
  ]
);

export const teamAnalyses = afora.table(
  "team_analyses",
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    teamId: uuid("team_id").notNull(),
    storageObjectId: uuid("storage_object_id"),
    payload: jsonb().notNull(),
    analyzedAt: timestamp("analyzed_at", { withTimezone: true, mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("analyses_team_idx").using(
      "btree",
      table.teamId.asc().nullsLast(),
      table.analyzedAt.desc().nullsFirst()
    ),
    foreignKey({
      columns: [table.teamId],
      foreignColumns: [teams.id],
      name: "team_analyses_team_id_fkey",
    }),
    foreignKey({
      columns: [table.storageObjectId],
      foreignColumns: [storageObjects.id],
      name: "team_analyses_storage_object_id_fkey",
    }),
    unique("team_analyses_storage_object_id_key").on(table.storageObjectId),
  ]
);

export const teamCompatibilityScores = afora.table(
  "team_compatibility_scores",
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    groupId: uuid("group_id").notNull(),
    teamId: uuid("team_id"),
    userId: uuid("user_id").notNull(),
    communicationScore: numeric("communication_score").notNull(),
    collaborationScore: numeric("collaboration_score").notNull(),
    technicalScore: numeric("technical_score").notNull(),
    leadershipScore: numeric("leadership_score").notNull(),
    overallScore: numeric("overall_score").notNull(),
    measuredAt: timestamp("measured_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("compatibility_group_team_idx").using(
      "btree",
      table.groupId.asc().nullsLast(),
      table.teamId.asc().nullsLast(),
      table.measuredAt.desc().nullsFirst()
    ),
    foreignKey({
      columns: [table.groupId],
      foreignColumns: [groups.id],
      name: "team_compatibility_scores_group_id_fkey",
    }),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: "team_compatibility_scores_user_id_fkey",
    }),
    foreignKey({
      columns: [table.teamId, table.groupId],
      foreignColumns: [teams.id, teams.groupId],
      name: "team_compatibility_scores_team_id_group_id_fkey",
    }),
    check(
      "team_compatibility_scores_communication_score_check",
      sql`(communication_score >= (0)::numeric) AND (communication_score <= (100)::numeric)`
    ),
    check(
      "team_compatibility_scores_collaboration_score_check",
      sql`(collaboration_score >= (0)::numeric) AND (collaboration_score <= (100)::numeric)`
    ),
    check(
      "team_compatibility_scores_technical_score_check",
      sql`(technical_score >= (0)::numeric) AND (technical_score <= (100)::numeric)`
    ),
    check(
      "team_compatibility_scores_leadership_score_check",
      sql`(leadership_score >= (0)::numeric) AND (leadership_score <= (100)::numeric)`
    ),
    check(
      "team_compatibility_scores_overall_score_check",
      sql`(overall_score >= (0)::numeric) AND (overall_score <= (100)::numeric)`
    ),
  ]
);

export const notifications = afora.table(
  "notifications",
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    legacyDocumentPath: text("legacy_document_path"),
    userId: uuid("user_id").notNull(),
    type: text().notNull(),
    title: text().notNull(),
    description: text().notNull(),
    link: text(),
    isRead: boolean("is_read").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("notifications_user_idx").using(
      "btree",
      table.userId.asc().nullsLast(),
      table.createdAt.desc().nullsFirst()
    ),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: "notifications_user_id_fkey",
    }),
    unique("notifications_legacy_document_path_key").on(table.legacyDocumentPath),
  ]
);

export const jobRuns = afora.table(
  "job_runs",
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    legacyDocumentPath: text("legacy_document_path"),
    functionName: text("function_name").notNull(),
    executedAt: timestamp("executed_at", { withTimezone: true, mode: "string" }).notNull(),
    executedBy: text("executed_by"),
    status: text().notNull(),
    tasksProcessed: integer("tasks_processed"),
    taskDetails: jsonb("task_details"),
    error: text(),
  },
  (table) => [
    unique("job_runs_legacy_document_path_key").on(table.legacyDocumentPath),
    check("job_runs_tasks_processed_check", sql`tasks_processed >= 0`),
  ]
);

export const sourceDocuments = migration.table(
  "source_documents",
  {
    path: text().primaryKey().notNull(),
    sourceExists: boolean("source_exists").notNull(),
    disposition: text().notNull(),
    rawDocument: jsonb("raw_document").notNull(),
  },
  (table) => [
    check(
      "source_documents_disposition_check",
      sql`disposition = ANY (ARRAY['normalized'::text, 'mirror'::text, 'archived'::text, 'recovered_parent'::text])`
    ),
  ]
);

export const issues = migration.table(
  "issues",
  {
    id: uuid().primaryKey().notNull(),
    code: text().notNull(),
    action: text().notNull(),
    sourcePath: text("source_path"),
    storageObjectId: uuid("storage_object_id"),
    detail: jsonb().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.sourcePath],
      foreignColumns: [sourceDocuments.path],
      name: "issues_source_path_fkey",
    }),
    foreignKey({
      columns: [table.storageObjectId],
      foreignColumns: [storageObjects.id],
      name: "issues_storage_object_id_fkey",
    }),
    check(
      "issues_action_check",
      sql`action = ANY (ARRAY['corrected'::text, 'archived'::text, 'review'::text, 'retained'::text])`
    ),
  ]
);

export const legacyScores = migration.table(
  "legacy_scores",
  {
    sourcePath: text("source_path").primaryKey().notNull(),
    legacyProjectId: text("legacy_project_id").notNull(),
    teamId: uuid("team_id"),
    userId: uuid("user_id"),
    totalPoints: integer("total_points"),
    tasksCompleted: integer("tasks_completed"),
    tasksAssigned: integer("tasks_assigned"),
    streak: integer(),
    averageCompletionTime: numeric("average_completion_time"),
    lastUpdated: timestamp("last_updated", { withTimezone: true, mode: "string" }),
  },
  (table) => [
    foreignKey({
      columns: [table.sourcePath],
      foreignColumns: [sourceDocuments.path],
      name: "legacy_scores_source_path_fkey",
    }),
    foreignKey({
      columns: [table.teamId],
      foreignColumns: [teams.id],
      name: "legacy_scores_team_id_fkey",
    }),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: "legacy_scores_user_id_fkey",
    }),
  ]
);

export const historicalTeamAnalyses = migration.table(
  "historical_team_analyses",
  {
    storageObjectId: uuid("storage_object_id").primaryKey().notNull(),
    legacyProjectId: text("legacy_project_id").notNull(),
    payload: jsonb().notNull(),
    evidence: jsonb().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.storageObjectId],
      foreignColumns: [storageObjects.id],
      name: "historical_team_analyses_storage_object_id_fkey",
    }),
  ]
);

export const authIdentities = afora.table(
  "auth_identities",
  {
    provider: text().notNull(),
    providerSubject: text("provider_subject").notNull(),
    userId: uuid("user_id").notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: "auth_identities_user_id_fkey",
    }),
    primaryKey({ columns: [table.provider, table.providerSubject], name: "auth_identities_pkey" }),
    unique("auth_identities_user_id_provider_key").on(table.userId, table.provider),
  ]
);

export const teamAssignments = afora.table(
  "team_assignments",
  {
    teamId: uuid("team_id").notNull(),
    groupId: uuid("group_id").notNull(),
    membershipId: uuid("membership_id").notNull(),
  },
  (table) => [
    index("team_assignments_member_idx").using("btree", table.membershipId.asc().nullsLast()),
    foreignKey({
      columns: [table.teamId, table.groupId],
      foreignColumns: [teams.id, teams.groupId],
      name: "team_assignments_team_id_group_id_fkey",
    }),
    foreignKey({
      columns: [table.membershipId, table.groupId],
      foreignColumns: [groupMemberships.id, groupMemberships.groupId],
      name: "team_assignments_membership_id_group_id_fkey",
    }),
    primaryKey({ columns: [table.teamId, table.membershipId], name: "team_assignments_pkey" }),
  ]
);
export const teamMemberships = afora.view("team_memberships", {
  teamId: uuid("team_id"),
  groupId: uuid("group_id"),
  membershipId: uuid("membership_id"),
  userId: uuid("user_id"),
  groupRole: text("group_role").$type<"admin" | "member">(),
}).as(sql`
SELECT a.team_id, a.group_id, a.membership_id, m.user_id, m.role AS group_role
FROM afora.team_assignments a
JOIN afora.group_memberships m ON m.id = a.membership_id
`);

export const groupMembershipStatus = afora.view("group_membership_status", {
  id: uuid(),
  groupId: uuid("group_id"),
  userId: uuid("user_id"),
  role: text().$type<"admin" | "member">(),
  joinedAt: timestamp("joined_at", { withTimezone: true, mode: "string" }),
  hardSkills: text("hard_skills"),
  communicationStyle: text("communication_style"),
  teamPreferences: text("team_preferences"),
  extremePreferences: text("extreme_preferences"),
  availabilityText: text("availability_text"),
  availability: jsonb(),
  teamCount: integer("team_count"),
  assignmentStatus: text("assignment_status").$type<"pending_assignment" | "assigned">(),
}).as(sql`
SELECT m.*, coalesce(a.team_count, 0) AS team_count,
       CASE WHEN a.team_count > 0 THEN 'assigned' ELSE 'pending_assignment' END AS assignment_status
FROM afora.group_memberships m
LEFT JOIN (
    SELECT membership_id, count(*)::integer AS team_count
    FROM afora.team_assignments GROUP BY membership_id
) a ON a.membership_id = m.id
`);

export const groupParticipants = afora.view("group_participants", {
  id: uuid(),
  groupId: uuid("group_id"),
  userId: uuid("user_id"),
  role: text().$type<"admin" | "member">(),
  joinedAt: timestamp("joined_at", { withTimezone: true, mode: "string" }),
  hardSkills: text("hard_skills"),
  communicationStyle: text("communication_style"),
  teamPreferences: text("team_preferences"),
  extremePreferences: text("extreme_preferences"),
  availabilityText: text("availability_text"),
  availability: jsonb(),
  teamCount: integer("team_count"),
  assignmentStatus: text("assignment_status").$type<"pending_assignment" | "assigned">(),
}).as(sql`
SELECT * FROM afora.group_membership_status WHERE team_count > 0
`);

export const activeStages = afora.view("active_stages", {
  id: uuid(),
  legacyDocumentPath: text("legacy_document_path"),
  teamId: uuid("team_id"),
  title: text(),
  position: integer(),
  sourceMissing: boolean("source_missing"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }),
}).as(sql`
SELECT * FROM afora.stages WHERE NOT source_missing
`);

export const activeTasks = afora.view("active_tasks", {
  id: uuid(),
  legacyDocumentPath: text("legacy_document_path"),
  stageId: uuid("stage_id"),
  title: text(),
  description: text(),
  position: integer(),
  assigneeId: uuid("assignee_id"),
  assignmentReason: text("assignment_reason"),
  status: text().$type<"available" | "assigned" | "in_progress" | "completed" | "overdue">(),
  progress: integer(),
  points: integer(),
  softDeadline: date("soft_deadline"),
  hardDeadline: date("hard_deadline"),
  assignedAt: timestamp("assigned_at", { withTimezone: true, mode: "string" }),
  completedAt: timestamp("completed_at", { withTimezone: true, mode: "string" }),
  canBeReassigned: boolean("can_be_reassigned"),
  autoDroppedAt: timestamp("auto_dropped_at", { withTimezone: true, mode: "string" }),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }),
}).as(sql`
SELECT t.* FROM afora.tasks t JOIN afora.active_stages s ON s.id = t.stage_id
`);

export const stageProgress = afora.view("stage_progress", {
  stageId: uuid("stage_id"),
  totalTasks: integer("total_tasks"),
  tasksCompleted: integer("tasks_completed"),
}).as(sql`
SELECT s.id AS stage_id, count(t.id)::integer AS total_tasks,
       count(t.id) FILTER (WHERE t.status = 'completed')::integer AS tasks_completed
FROM afora.active_stages s LEFT JOIN afora.active_tasks t ON t.stage_id = s.id
GROUP BY s.id
`);

export const teamLeaderboard = afora.view("team_leaderboard", {
  teamId: uuid("team_id"),
  userId: uuid("user_id"),
  // You can use { mode: "bigint" } if numbers are exceeding js number limitations
  totalPoints: bigint("total_points", { mode: "number" }),
  tasksCompleted: integer("tasks_completed"),
  tasksAssigned: integer("tasks_assigned"),
  averageCompletionHours: numeric("average_completion_hours"),
  streak: integer(),
}).as(sql`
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
LEFT JOIN recent_streak r USING (team_id, user_id)
`);

export const groupMeetings = afora.table(
  "group_meetings",
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    teamId: uuid("team_id"),
    scopeVersion: integer("scope_version").default(0).notNull(),
    title: text().notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true, mode: "string" }).notNull(),
    durationMinutes: integer("duration_minutes").notNull(),
    recurrence: text().$type<"once" | "daily" | "weekly">().notNull(),
    prompts: jsonb().$type<{ label: string; count: number }[]>().notNull(),
  },
  (table) => [
    index("group_meetings_group_idx").on(table.groupId),
    foreignKey({
      columns: [table.teamId, table.groupId],
      foreignColumns: [teams.id, teams.groupId],
      name: "group_meetings_team_group_fk",
    }).onDelete("cascade"),
  ]
);

export const meetingCheckIns = afora.table(
  "meeting_check_ins",
  {
    meetingId: uuid("meeting_id")
      .notNull()
      .references(() => groupMeetings.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    scopeVersion: integer("scope_version").default(0).notNull(),
    occurrence: timestamp({ withTimezone: true, mode: "string" }).notNull(),
    answers: jsonb().$type<{ label: string; values: string[] }[]>().notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.meetingId, table.userId, table.occurrence, table.scopeVersion],
      name: "meeting_check_ins_scope_pk",
    }),
  ]
);

export const dailyQuests = afora.table(
  "daily_quests",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    day: date().notNull(),
    dismissedAt: timestamp("dismissed_at", { withTimezone: true, mode: "string" }),
    completedAt: timestamp("completed_at", { withTimezone: true, mode: "string" }),
    goodThings: text("good_things").array(),
    badThings: text("bad_things").array(),
    teamQuestion: text("team_question"),
    teamRating: integer("team_rating"),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.day], name: "daily_quests_pk" }),
    check(
      "daily_quests_team_response_check",
      sql`(${table.teamQuestion} IS NULL AND ${table.teamRating} IS NULL) OR (${table.completedAt} IS NOT NULL AND ${table.teamQuestion} IS NOT NULL AND ${table.teamRating} IS NOT NULL AND ${table.teamRating} BETWEEN 1 AND 5)`
    ),
    check(
      "daily_quests_answers_check",
      sql`(${table.completedAt} IS NULL AND ${table.goodThings} IS NULL AND ${table.badThings} IS NULL) OR (${table.completedAt} IS NOT NULL AND ${table.goodThings} IS NOT NULL AND ${table.badThings} IS NOT NULL AND cardinality(${table.goodThings}) = 3 AND cardinality(${table.badThings}) = 3)`
    ),
  ]
);

export const taskPriorities = afora.table(
  "task_priorities",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    taskId: uuid("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    priority: integer(),
    rank: integer().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.taskId], name: "task_priorities_pk" }),
    check("task_priorities_priority_check", sql`${table.priority} BETWEEN 0 AND 3`),
    check("task_priorities_rank_check", sql`${table.rank} >= 0`),
  ]
);

export const mascotRewards = afora.table(
  "mascot_rewards",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    source: text().notNull(),
    points: integer().notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.source] })]
);

export const careerApplications = afora.table(
  "career_applications",
  {
    id: uuid().defaultRandom().primaryKey().notNull(),
    jobSlug: text("job_slug").notNull(),
    fullName: text("full_name").notNull(),
    email: text().notNull(),
    phone: text(),
    affiliation: text(),
    portfolioUrl: text("portfolio_url"),
    linkedinUrl: text("linkedin_url"),
    otherLinks: text("other_links"),
    note: text(),
    resumeObjectId: uuid("resume_object_id"),
    resumeFilename: text("resume_filename"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).defaultNow().notNull(),
  },
  (table) => [
    unique("career_applications_job_slug_email_key").on(table.jobSlug, table.email),
    index("career_applications_job_slug_idx").using("btree", table.jobSlug.asc().nullsLast()),
    foreignKey({
      columns: [table.resumeObjectId],
      foreignColumns: [storageObjects.id],
      name: "career_applications_resume_object_id_fkey",
    }),
  ]
);
