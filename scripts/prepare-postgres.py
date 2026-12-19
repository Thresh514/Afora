#!/usr/bin/env python3
"""Normalize a paired Firestore/Storage backup into private PostgreSQL load data."""

import argparse
from collections import Counter, defaultdict
from datetime import date, datetime, timezone, timedelta
import gzip
from hashlib import sha256
import json
import os
from pathlib import Path
import uuid


NAMESPACE = uuid.uuid5(uuid.NAMESPACE_URL, "afora:firestore-postgres:v1")


def uid(kind, key):
    return str(uuid.uuid5(NAMESPACE, f"{kind}:{key}"))


def decode(value):
    kind, data = next(iter(value.items()))
    if kind == "integerValue":
        return int(data)
    if kind == "nullValue":
        return None
    if kind == "arrayValue":
        return [decode(item) for item in data.get("values", [])]
    if kind == "mapValue":
        return {key: decode(item) for key, item in data.get("fields", {}).items()}
    return data


def timestamp(value):
    if not value:
        return None
    if isinstance(value, dict):
        seconds = value.get("seconds", value.get("_seconds"))
        nanos = value.get("nanoseconds", value.get("_nanoseconds", 0))
        if seconds is None:
            return None
        return (
            datetime.fromtimestamp(seconds, timezone.utc)
            + timedelta(microseconds=nanos // 1000)
        ).isoformat()
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        raise ValueError(f"Timestamp without timezone: {value!r}")
    return parsed.astimezone(timezone.utc).isoformat()


def email(value):
    return value.strip().lower() if isinstance(value, str) and "@" in value else None


def text(value):
    return value if isinstance(value, str) and value.strip() else None


def iso_date(value):
    return date.fromisoformat(value).isoformat() if value else None


def read_json(path):
    return json.loads(path.read_text())


def write_private(path, content):
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w") as file:
        file.write(content)


TABLES = [
    "afora.storage_objects",
    "afora.users",
    "afora.auth_identities",
    "afora.auth_recovery_codes",
    "afora.user_contacts",
    "afora.user_onboarding",
    "afora.groups",
    "afora.group_memberships",
    "afora.teams",
    "afora.team_assignments",
    "afora.stages",
    "afora.tasks",
    "afora.task_comments",
    "afora.task_submissions",
    "afora.task_attachments",
    "afora.team_analyses",
    "afora.team_compatibility_scores",
    "afora.notifications",
    "afora.job_runs",
    "migration.source_documents",
    "migration.issues",
    "migration.legacy_scores",
    "migration.historical_team_analyses",
]


def prepare(backup, storage_dir):
    firestore = read_json(backup / "manifest.json")
    data = (backup / "documents.ndjson").read_bytes()
    assert (
        sha256(data).hexdigest() == firestore["sha256"]
    ), "Firestore checksum mismatch"
    storage = read_json(storage_dir / "manifest.json")
    links = read_json(storage_dir / "firestore-links.json")
    assert (
        storage["firestoreSha256"] == firestore["sha256"]
    ), "Storage belongs to a different snapshot"
    assert storage["liveObjectCount"] == len(
        links["associations"]
    ), "Incomplete linkage report"
    raw = [json.loads(line) for line in data.splitlines()]
    root = f"projects/{firestore['projectId']}/databases/{firestore['databaseId']}/documents/"
    docs = {}
    for record in raw:
        assert record["name"].startswith(root)
        path = record["name"][len(root) :]
        assert path not in docs, "Duplicate document path"
        docs[path] = {
            "raw": record,
            "parts": path.split("/"),
            "exists": "createTime" in record,
            "fields": {
                key: decode(value) for key, value in record.get("fields", {}).items()
            },
            "disposition": "archived",
        }
    assert sum(doc["exists"] for doc in docs.values()) == firestore["documentCount"]
    assert len(docs) == firestore["documentCount"] + firestore["missingParentCount"]

    rows = {table: [] for table in TABLES}
    issues = rows["migration.issues"]

    def add(table, **values):
        rows[table].append(values)
        return values

    def issue(code, action, path=None, file_id=None, **detail):
        add(
            "migration.issues",
            id=uid("issue", f"{len(issues)}:{code}:{path}:{file_id}"),
            code=code,
            action=action,
            source_path=path,
            storage_object_id=file_id,
            detail=detail,
        )

    def collection(name, include_missing=False):
        return {
            path: doc
            for path, doc in docs.items()
            if doc["parts"][-2] == name and (doc["exists"] or include_missing)
        }

    def mark(path, disposition="normalized"):
        docs[path]["disposition"] = disposition

    def created(doc):
        return timestamp(doc["raw"].get("createTime"))

    def updated(doc):
        return timestamp(doc["raw"].get("updateTime"))

    # Preserve exact object identity and verify every backed-up byte before using it.
    files = {}
    object_by_name = {}
    for obj in storage["objects"]:
        meta = obj["metadata"]
        local_path = storage_dir / obj["localPath"]
        content = local_path.read_bytes()
        assert (
            len(content) == obj["bytes"]
            and sha256(content).hexdigest() == obj["sha256"]
        ), "Storage checksum mismatch"
        file_id = uid(
            "storage", f"{storage['bucket']}/{meta['name']}#{meta['generation']}"
        )
        files[file_id] = (obj, content)
        if obj["live"]:
            object_by_name[meta["name"]] = file_id
        add(
            "afora.storage_objects",
            id=file_id,
            source_bucket=storage["bucket"],
            source_key=meta["name"],
            source_generation=str(meta["generation"]),
            content_type=meta.get("contentType"),
            size_bytes=obj["bytes"],
            sha256=obj["sha256"],
            backup_path=str(local_path.relative_to(backup)),
            destination_bucket=None,
            destination_key=None,
            created_at=timestamp(meta.get("timeCreated")),
        )
    assert len(files) == storage["objectCount"]
    direct_files = {
        (ref["document"].removeprefix(root), tuple(ref["fieldPath"])): object_by_name[
            ref["name"]
        ]
        for ref in links["references"]
        if ref["status"] == "matched"
    }
    for ref in links["references"]:
        if ref["status"] != "matched":
            issue(
                "unresolved_storage_reference",
                "review",
                ref["document"].removeprefix(root),
                reference=ref["name"],
            )

    # UUIDs are deterministically seeded from the legacy document identities.
    users = {}
    users_by_email = {}
    for path, doc in collection("users").items():
        f, legacy = doc["fields"], doc["parts"][-1]
        address = email(legacy) or email(f.get("email"))
        if address and address in users_by_email:
            raise ValueError("Duplicate canonical user email requires explicit merge")
        user_id = uid("user", path)
        users[legacy] = user_id
        if address:
            users_by_email[address] = user_id
            if not f.get("email"):
                issue("email_recovered_from_document_id", "corrected", path)
            elif email(f["email"]) != address:
                issue("conflicting_user_email", "review", path)
        else:
            issue("unlinked_legacy_identity", "retained", path)
        avatar = direct_files.get((path, ("userImage",))) or direct_files.get(
            (path, ("avatarStoragePath",))
        )
        add(
            "afora.users",
            id=user_id,
            legacy_document_id=legacy,
            email=address,
            display_name=text(f.get("displayName")) or text(f.get("username")),
            avatar_url=None if avatar else text(f.get("userImage")),
            avatar_object_id=avatar,
            gender=f.get("gender"),
            demographic=f.get("demographic"),
            profile_state="profile" if address else "unlinked_legacy",
            allow_matching=f.get("allowMatching", True),
            allow_task_assignment=f.get("allowTaskAssignment", True),
            allow_group_evaluation=f.get("allowGroupEvaluation", True),
            animations_enabled=f.get("animationsEnabled", True),
            matching_preference_updated_at=timestamp(
                f.get("matchingPreferenceUpdatedAt")
            ),
            task_assignment_preference_updated_at=timestamp(
                f.get("taskAssignmentPreferenceUpdatedAt")
            ),
            group_evaluation_preference_updated_at=timestamp(
                f.get("groupEvaluationPreferenceUpdatedAt")
            ),
            animation_preference_updated_at=timestamp(
                f.get("animationPreferenceUpdatedAt")
            ),
            created_at=created(doc),
            updated_at=updated(doc),
        )
        if legacy.startswith("user_") and not address:
            add(
                "afora.auth_identities",
                provider="clerk",
                provider_subject=legacy,
                user_id=user_id,
            )
        if f.get("googleSubject"):
            add(
                "afora.auth_identities",
                provider="google",
                provider_subject=f["googleSubject"],
                user_id=user_id,
            )
        if any(
            key in f
            for key in (
                "phone",
                "backupPhones",
                "notificationPreference",
                "notificationPermissionGranted",
            )
        ):
            add(
                "afora.user_contacts",
                user_id=user_id,
                phone=text(f.get("phone")),
                phone_verified=f.get("phoneVerified"),
                backup_phones=f.get("backupPhones"),
                notification_preference=f.get("notificationPreference"),
                notification_permission_granted=f.get("notificationPermissionGranted"),
            )
        if f.get("securityCodeBackup"):
            code_hash = f["securityCodeBackup"]
            assert len(code_hash) == 64 and all(
                char in "0123456789abcdef" for char in code_hash
            )
            add(
                "afora.auth_recovery_codes",
                user_id=user_id,
                code_hash=code_hash,
                hash_scheme="legacy_sha256",
                issued_at=None,
                used_at=None,
                revoked_at=None,
            )
            issue("legacy_recovery_hash_migrated", "retained", path)
        responses = f.get("onboardingSurveyResponse")
        if responses is not None or "softSkills" in f:
            legacy_only = "softSkills" not in f or "targetIndustry" not in f
            if legacy_only:
                issue("unstructured_onboarding_answers", "retained", path)
            add(
                "afora.user_onboarding",
                user_id=user_id,
                soft_skills=f.get("softSkills"),
                target_industries=f.get("targetIndustry"),
                aspirations=(
                    f.get("aspirations")
                    if "aspirations" in f
                    else (
                        text(responses[2]) if responses and len(responses) > 2 else None
                    )
                ),
                legacy_responses=responses,
            )
        mark(path)

    def user_for(identity):
        return users.get(identity) or users_by_email.get(email(identity))

    def referenced_user(identity, path):
        found = user_for(identity)
        if found:
            return found
        address = email(identity)
        if not address:
            raise ValueError("Unrecognized member identity in authoritative source")
        user_id = uid("reference-user", address)
        users_by_email[address] = user_id
        add(
            "afora.users",
            id=user_id,
            email=address,
            profile_state="reference_only",
            allow_matching=True,
            allow_task_assignment=True,
            allow_group_evaluation=True,
            animations_enabled=True,
        )
        issue("missing_user_profile", "corrected", path, referenced_user_id=user_id)
        return user_id

    # Group memberships own identity, group permissions, and group onboarding data.
    # Team assignment rows reference a membership, while reverse Firestore references are mirrors.
    orgs = {}
    org_members = {}
    org_mirrors = {
        (doc["parts"][3], email(doc["parts"][1])): (path, doc)
        for path, doc in collection("orgs").items()
    }
    used_org_mirrors = set()
    for path, doc in collection("organizations").items():
        f, legacy = doc["fields"], doc["parts"][-1]
        org_id = uid("org", legacy)
        orgs[legacy] = org_id
        background = direct_files.get((path, ("backgroundImage",)))
        add(
            "afora.groups",
            id=org_id,
            legacy_document_id=legacy,
            title=f["title"],
            description=f.get("description", ""),
            background_url=None if background else text(f.get("backgroundImage")),
            background_object_id=background,
            created_at=timestamp(f.get("createdAt")) or created(doc),
        )
        mark(path)
        roles = {email(member): ("member", member) for member in f.get("members", [])}
        roles.update(
            {email(member): ("admin", member) for member in f.get("admins", [])}
        )
        for address, (role, member) in roles.items():
            user_id = referenced_user(member, path)
            membership_id = uid("group-membership", f"{org_id}:{user_id}")
            org_members[(legacy, address)] = (membership_id, user_id)
            pair = org_mirrors.get((legacy, address))
            answers = []
            joined = None
            if pair:
                mirror_path, mirror = pair
                mf = mirror["fields"]
                used_org_mirrors.add(mirror_path)
                mark(mirror_path, "mirror")
                old_roles = (
                    mf.get("role")
                    if isinstance(mf.get("role"), list)
                    else [mf.get("role")]
                )
                if role not in old_roles:
                    issue(
                        "organization_role_disagrees_with_canonical",
                        "corrected",
                        mirror_path,
                        canonical_role=role,
                    )
                joined = timestamp(mf.get("createdAt")) or created(mirror)
                answers = mf.get("projOnboardingSurveyResponse", [])
            else:
                issue(
                    "missing_organization_membership_mirror",
                    "corrected",
                    path,
                    user_id=user_id,
                )
            slots = (answers + [None] * 5)[:5]
            availability = None
            if slots[4]:
                try:
                    candidate = json.loads(slots[4])
                    if isinstance(candidate, dict):
                        availability = candidate
                except (ValueError, TypeError):
                    pass
            add(
                "afora.group_memberships",
                id=membership_id,
                group_id=org_id,
                user_id=user_id,
                role=role,
                joined_at=joined,
                hard_skills=slots[0],
                communication_style=slots[1],
                team_preferences=slots[2],
                extreme_preferences=slots[3],
                availability_text=None if availability else slots[4],
                availability=availability,
            )
    for path, doc in collection("orgs").items():
        if path in used_org_mirrors:
            continue
        f = doc["fields"]
        issue(
            (
                "orphan_organization_membership"
                if doc["parts"][-1] not in orgs
                else "stale_organization_membership"
            ),
            "archived",
            path,
            legacy_role=f.get("role"),
        )
        if isinstance(f.get("role"), list) or f.get("role") not in ("admin", "member"):
            issue(
                "obsolete_membership_role", "archived", path, legacy_role=f.get("role")
            )

    projects = {}
    project_members = {}
    project_org = {}
    active_participants = set()
    for path, doc in collection("projects").items():
        f, legacy = doc["fields"], doc["parts"][-1]
        org_legacy = f["orgId"]
        if org_legacy not in orgs:
            issue("project_missing_organization", "archived", path)
            continue
        project_id, org_id = uid("project", legacy), orgs[org_legacy]
        projects[legacy], project_org[legacy] = project_id, org_legacy
        add(
            "afora.teams",
            id=project_id,
            legacy_document_id=legacy,
            group_id=org_id,
            title=f["title"],
            description=f.get("description"),
            team_type=f.get("projectType"),
            team_size=f.get("teamSize"),
            charter_answers=f.get("teamCharterResponse"),
            created_at=timestamp(f.get("createdAt")) or created(doc),
        )
        mark(path)
        roles = {email(m): "member" for m in f.get("members", [])}
        roles.update({email(m): "admin" for m in f.get("admins", [])})
        participants = {
            email(m) for m in f.get("members", []) + f.get("adminsAsUsers", [])
        }
        for address in sorted(roles.keys() | participants):
            role = roles.get(address)
            membership = org_members.get((org_legacy, address))
            if membership is None:
                issue(
                    "project_person_not_in_organization",
                    "review",
                    path,
                    address=address,
                )
                continue
            membership_id, user_id = membership
            project_members[(legacy, address)] = role
            # The legacy project admins array included oversight-only Group administrators.
            # In the new model only actual Team participants receive an assignment.
            if address not in participants:
                issue(
                    "legacy_team_admin_only_archived",
                    "archived",
                    path,
                    membership_id=membership_id,
                    legacy_team_role=role,
                )
                continue
            active_participants.add((legacy, user_id))
            if role is None:
                issue(
                    "legacy_admin_participation_normalized",
                    "corrected",
                    path,
                    user_id=user_id,
                )
            add(
                "afora.team_assignments",
                team_id=project_id,
                group_id=org_id,
                membership_id=membership_id,
            )

    seen_project_mirrors = set()
    for path, doc in collection("projs").items():
        f, p = doc["fields"], doc["parts"]
        legacy = p[-1]
        if legacy not in projects:
            issue("orphan_project_mirror", "archived", path)
        elif p[0] == "organizations" and project_org[legacy] != p[1]:
            issue("project_mirror_wrong_organization", "archived", path)
        elif p[0] == "users" and (
            (legacy, email(p[1])) not in project_members
            or f.get("orgId") != project_org[legacy]
        ):
            issue("stale_project_membership_mirror", "archived", path)
        else:
            mark(path, "mirror")
            if p[0] == "users":
                seen_project_mirrors.add((legacy, email(p[1])))
            else:
                canonical = docs[f"projects/{legacy}"]["fields"]
                differences = [
                    key
                    for key in ("title", "members", "admins", "teamSize")
                    if key in f and f[key] != canonical.get(key)
                ]
                if differences:
                    issue("project_mirror_drift", "corrected", path, fields=differences)
    for legacy, address in sorted(project_members.keys() - seen_project_mirrors):
        issue(
            "missing_project_membership_mirror",
            "corrected",
            f"projects/{legacy}",
            user_id=user_for(address),
        )

    stages = {}
    for path, doc in collection("stages", include_missing=True).items():
        legacy_project = doc["parts"][1]
        if legacy_project not in projects:
            issue("stage_missing_project", "archived", path)
            continue
        f = doc["fields"]
        stage_id = uid("stage", path)
        stages[path] = (stage_id, doc["exists"])
        add(
            "afora.stages",
            id=stage_id,
            legacy_document_path=path,
            team_id=projects[legacy_project],
            title=f.get("title"),
            position=f.get("order"),
            source_missing=not doc["exists"],
            created_at=created(doc),
        )
        mark(path, "normalized" if doc["exists"] else "recovered_parent")
        if not doc["exists"]:
            issue("missing_stage_parent", "retained", path, stage_id=stage_id)

    tasks = {}
    by_stage = defaultdict(list)
    for path, doc in collection("tasks").items():
        stage_path = "/".join(doc["parts"][:-2])
        by_stage[stage_path].append((path, doc))
    for stage_path, children in by_stage.items():
        if stage_path not in stages:
            for path, _ in children:
                issue("task_without_recoverable_stage", "archived", path)
            continue
        stage_id, active = stages[stage_path]
        children.sort(
            key=lambda item: (
                item[1]["fields"]["order"],
                item[1]["raw"]["createTime"],
                item[0],
            )
        )
        positions = [doc["fields"]["order"] for _, doc in children]
        renumber = len(set(positions)) != len(positions)
        for index, (path, doc) in enumerate(children):
            f = doc["fields"]
            task_id = uid("task", path)
            tasks[path] = task_id
            position = index if renumber else f["order"]
            if position != f["order"]:
                issue(
                    "duplicate_task_order",
                    "corrected",
                    path,
                    previous=f["order"],
                    position=position,
                )
            if not active:
                issue("task_under_missing_stage", "retained", path, stage_id=stage_id)
            status, progress = f["status"], f["completion_percentage"]
            if (
                status == "completed"
                and f.get("isCompleted") is True
                and progress != 100
            ):
                issue(
                    "completed_task_progress_mismatch",
                    "corrected",
                    path,
                    previous=progress,
                    progress=100,
                )
                progress = 100
            if (status == "completed") != bool(f.get("isCompleted")):
                raise ValueError(
                    "Task state disagrees with completion flag; needs review"
                )
            if "canBeReassigned" in f and "can_be_reassigned" in f:
                if f["canBeReassigned"] != f["can_be_reassigned"]:
                    issue("conflicting_reassignment_flags", "review", path)
                else:
                    issue("duplicate_reassignment_alias", "corrected", path)
            assignee_id = user_for(f.get("assignee"))
            if f.get("assignee") and not assignee_id:
                issue("task_assignee_missing_user", "review", path)
            if (
                assignee_id
                and (doc["parts"][1], assignee_id) not in active_participants
            ):
                issue(
                    "task_assignee_not_current_participant",
                    "retained" if not active else "review",
                    path,
                    user_id=assignee_id,
                )
            add(
                "afora.tasks",
                id=task_id,
                legacy_document_path=path,
                stage_id=stage_id,
                title=f["title"],
                description=f.get("description", ""),
                position=position,
                assignee_id=assignee_id,
                assignment_reason=text(f.get("assignment_reason")),
                status=status,
                progress=progress,
                points=f["points"],
                soft_deadline=iso_date(f.get("soft_deadline")),
                hard_deadline=iso_date(f.get("hard_deadline")),
                assigned_at=timestamp(f.get("assigned_at")),
                completed_at=timestamp(f.get("completed_at")),
                can_be_reassigned=f.get(
                    "can_be_reassigned", f.get("canBeReassigned", True)
                ),
                auto_dropped_at=timestamp(f.get("auto_dropped_at")),
                created_at=created(doc),
                updated_at=updated(doc),
            )
            mark(path)

    for name in ("public", "private", "submissions"):
        for path, doc in collection(name).items():
            f = doc["fields"]
            task_id = tasks.get("/".join(doc["parts"][:-2]))
            if not task_id:
                issue("dependent_task_record_missing_task", "archived", path)
                continue
            if name == "submissions":
                add(
                    "afora.task_submissions",
                    id=uid("submission", path),
                    legacy_document_path=path,
                    task_id=task_id,
                    author_id=user_for(f.get("user_email")),
                    content=f["content"],
                    submitted_at=timestamp(f.get("submitted_at")) or created(doc),
                )
            else:
                add(
                    "afora.task_comments",
                    id=uid("comment", path),
                    legacy_document_path=path,
                    task_id=task_id,
                    author_id=user_for(f.get("uid")),
                    visibility=name,
                    message=f["message"],
                    posted_at=timestamp(f.get("time")) or created(doc),
                )
                if isinstance(f.get("time"), dict):
                    issue("serialized_comment_timestamp", "corrected", path)
            mark(path)

    # The old score counters included repeated increments and deleted tasks. Preserve them as source snapshots.
    for path, doc in collection("user_scores").items():
        f = doc["fields"]
        project_id = projects.get(f["project_id"])
        add(
            "migration.legacy_scores",
            source_path=path,
            legacy_project_id=f["project_id"],
            team_id=project_id,
            user_id=user_for(f.get("user_email")),
            total_points=f.get("total_points"),
            tasks_completed=f.get("tasks_completed"),
            tasks_assigned=f.get("tasks_assigned"),
            streak=f.get("streak"),
            average_completion_time=f.get("average_completion_time"),
            last_updated=timestamp(f.get("last_updated")),
        )
        issue(
            "orphan_project_score" if not project_id else "unreliable_legacy_score",
            "archived",
            path,
        )

    for path, doc in collection("team_compatibility_scores").items():
        f = doc["fields"]
        org_id, project_id, user_id = (
            orgs.get(f.get("org_id")),
            projects.get(f.get("project_id")),
            user_for(f.get("user_email")),
        )
        if not org_id or not user_id or (f.get("project_id") and not project_id):
            issue("orphan_compatibility_score", "archived", path)
            continue
        add(
            "afora.team_compatibility_scores",
            id=uid("compatibility", path),
            group_id=org_id,
            team_id=project_id,
            user_id=user_id,
            **{
                key: f[key]
                for key in (
                    "communication_score",
                    "collaboration_score",
                    "technical_score",
                    "leadership_score",
                    "overall_score",
                )
            },
            measured_at=timestamp(f.get("last_updated")) or created(doc),
        )
        mark(path)

    for path, doc in collection("notifications").items():
        f = doc["fields"]
        user_id = user_for(doc["parts"][1])
        if not user_id:
            issue("orphan_notification", "archived", path)
            continue
        try:
            sent_at = timestamp(f.get("time")) or created(doc)
        except ValueError:
            sent_at = created(doc)
            issue(
                "relative_notification_time",
                "corrected",
                path,
                timestamp_source="document_create_time",
            )
        add(
            "afora.notifications",
            id=uid("notification", path),
            legacy_document_path=path,
            user_id=user_id,
            type=f["type"],
            title=f["title"],
            description=f.get("description", f.get("message", "")),
            link=f.get("link"),
            is_read=f.get("read", False),
            created_at=sent_at,
        )
        mark(path)

    for path, doc in collection("function_logs").items():
        f = doc["fields"]
        add(
            "afora.job_runs",
            id=uid("log", path),
            legacy_document_path=path,
            function_name=f["functionName"],
            executed_at=timestamp(f.get("executedAt")) or created(doc),
            executed_by=f.get("executedBy"),
            status=f["status"],
            tasks_processed=f.get("tasksProcessed"),
            task_details=f.get("taskDetails"),
            error=f.get("error"),
        )
        mark(path)

    historical = {
        analysis["name"]: analysis for analysis in links["historicalProjectAnalyses"]
    }
    associations = {
        association["name"]: association for association in links["associations"]
    }
    for name, file_id in object_by_name.items():
        obj, content = files[file_id]
        prefix, *parts = name.split("/")
        association = associations[name]
        if prefix == "tasksSubmission":
            matches = {
                tasks.get(match["document"].removeprefix(root))
                for match in association["matches"]
            } - {None}
            if len(matches) == 1:
                add(
                    "afora.task_attachments",
                    storage_object_id=file_id,
                    task_id=next(iter(matches)),
                    uploader_id=None,
                    filename=parts[-1],
                    uploaded_at=timestamp(obj["metadata"].get("timeCreated")),
                )
            else:
                issue(
                    "unlinked_task_attachment",
                    "archived",
                    file_id=file_id,
                    legacy_task_id=parts[0],
                    candidate_count=len(matches),
                )
        elif prefix == "team_analysis":
            payload = json.loads(
                gzip.decompress(content)
                if obj["metadata"].get("contentEncoding") == "gzip"
                else content
            )
            legacy_project = parts[0]
            project_id = projects.get(legacy_project)
            if project_id:
                project = docs[f"projects/{legacy_project}"]["fields"]
                info = project.get("lastTeamAnalysis", {})
                add(
                    "afora.team_analyses",
                    id=uid("analysis", name),
                    team_id=project_id,
                    storage_object_id=file_id,
                    payload=payload,
                    analyzed_at=(
                        timestamp(info.get("timestamp"))
                        if info.get("filePath") == name
                        else None
                    ),
                    created_at=timestamp(obj["metadata"].get("timeCreated")),
                )
            else:
                add(
                    "migration.historical_team_analyses",
                    storage_object_id=file_id,
                    legacy_project_id=legacy_project,
                    payload=payload,
                    evidence=historical.get(name, association),
                )
                issue(
                    "analysis_missing_project",
                    "archived",
                    file_id=file_id,
                    legacy_project_id=legacy_project,
                )
        elif not association["matches"]:
            issue("unreferenced_storage_object", "archived", file_id=file_id)

    for path, doc in docs.items():
        add(
            "migration.source_documents",
            path=path,
            source_exists=doc["exists"],
            disposition=doc["disposition"],
            raw_document=doc["raw"],
        )
        if doc["disposition"] == "archived" and not any(
            item["source_path"] == path for item in issues
        ):
            issue("unmapped_source_document", "review", path)

    active_stages = {
        row["id"]: row["team_id"]
        for row in rows["afora.stages"]
        if not row["source_missing"]
    }
    active_tasks = [
        task for task in rows["afora.tasks"] if task["stage_id"] in active_stages
    ]
    memberships = {member["id"]: member for member in rows["afora.group_memberships"]}
    assignments = rows["afora.team_assignments"]
    assignment_counts = Counter(
        assignment["membership_id"] for assignment in assignments
    )
    participant_ids = {
        (assignment["team_id"], memberships[assignment["membership_id"]]["user_id"])
        for assignment in assignments
    }
    assert all(
        memberships[assignment["membership_id"]]["group_id"] == assignment["group_id"]
        for assignment in assignments
    ), "Team assignment crosses group boundaries"
    assert all(
        task["assignee_id"] is None
        or (active_stages[task["stage_id"]], task["assignee_id"]) in participant_ids
        for task in active_tasks
    ), "Active task assignee not in participant list"
    report = {
        "firestore_read_time": firestore["readTime"],
        "storage_listed_at": storage["listedAt"],
        "source_documents": len(docs),
        "source_live_documents": firestore["documentCount"],
        "source_missing_parents": firestore["missingParentCount"],
        "source_storage_objects": len(files),
        "source_dispositions": dict(
            Counter(doc["disposition"] for doc in docs.values())
        ),
        "table_counts": {table: len(items) for table, items in rows.items()},
        "group_membership_status": {
            "memberships": len(memberships),
            "pending_assignment": len(memberships) - len(assignment_counts),
            "assigned": len(assignment_counts),
            "multiple_teams": sum(count > 1 for count in assignment_counts.values()),
            "team_assignments": len(assignments),
        },
        "group_roles": dict(Counter(member["role"] for member in memberships.values())),
        "issue_counts": dict(sorted(Counter(item["code"] for item in issues).items())),
        "issue_actions": dict(Counter(item["action"] for item in issues)),
        "active_stages": len(active_stages),
        "active_tasks": len(active_tasks),
        "historical_tasks": len(rows["afora.tasks"]) - len(active_tasks),
        "active_task_statuses": dict(Counter(task["status"] for task in active_tasks)),
    }
    return rows, report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("backup", type=Path)
    parser.add_argument("--storage", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    backup = args.backup.resolve()
    storage_candidates = list(backup.glob("storage-*/manifest.json"))
    if not args.storage and len(storage_candidates) != 1:
        parser.error("Select a specific Storage snapshot using --storage")
    storage = args.storage.resolve() if args.storage else storage_candidates[0].parent
    output = args.output.resolve() if args.output else backup / "postgres-cleaned-v4"
    rows, report = prepare(backup, storage)
    if output.exists():
        raise FileExistsError(output)
    partial = output.with_name(output.name + ".partial")
    partial.mkdir(mode=0o700)
    schema = (
        Path(__file__).resolve().parents[1] / "database" / "postgres" / "schema.sql"
    )
    write_private(partial / "schema.sql", schema.read_text())
    write_private(
        partial / "normalized-data.json",
        json.dumps(rows, ensure_ascii=False, indent=2) + "\n",
    )
    write_private(
        partial / "audit-report.json",
        json.dumps(report, ensure_ascii=False, indent=2) + "\n",
    )
    statements = [
        "\\set ON_ERROR_STOP on",
        "BEGIN;",
        "SET LOCAL standard_conforming_strings = on;",
    ]
    for table, items in rows.items():
        if not items:
            continue
        serialized = json.dumps(
            items, ensure_ascii=False, separators=(",", ":")
        ).replace("'", "''")
        statements.append(
            f"INSERT INTO {table} SELECT * FROM jsonb_populate_recordset(NULL::{table}, '{serialized}'::jsonb);"
        )
    statements.append("COMMIT;")
    write_private(partial / "load.sql", "\n".join(statements) + "\n")
    partial.rename(output)
    print(json.dumps({"output": str(output), **report}, indent=2))


if __name__ == "__main__":
    main()
