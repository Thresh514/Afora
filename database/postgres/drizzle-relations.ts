import { relations } from "drizzle-orm/relations";
import {
  storageObjects,
  users,
  authRecoveryCodes,
  userContacts,
  userOnboarding,
  groups,
  groupMemberships,
  teams,
  stages,
  tasks,
  taskComments,
  taskSubmissions,
  taskAttachments,
  teamAnalyses,
  teamCompatibilityScores,
  notifications,
  sourceDocuments,
  issues,
  legacyScores,
  historicalTeamAnalyses,
  authIdentities,
  teamAssignments,
} from "./drizzle-schema.ts";

export const usersRelations = relations(users, ({ one, many }) => ({
  storageObject: one(storageObjects, {
    fields: [users.avatarObjectId],
    references: [storageObjects.id],
  }),
  recoveryCode: one(authRecoveryCodes),
  contact: one(userContacts),
  onboarding: one(userOnboarding),
  groupMemberships: many(groupMemberships),
  tasks: many(tasks),
  taskComments: many(taskComments),
  taskSubmissions: many(taskSubmissions),
  taskAttachments: many(taskAttachments),
  teamCompatibilityScores: many(teamCompatibilityScores),
  notifications: many(notifications),
  legacyScores: many(legacyScores),
  authIdentities: many(authIdentities),
}));

export const storageObjectsRelations = relations(storageObjects, ({ many }) => ({
  users: many(users),
  groups: many(groups),
  taskAttachments: many(taskAttachments),
  teamAnalyses: many(teamAnalyses),
  issues: many(issues),
  historicalTeamAnalyses: many(historicalTeamAnalyses),
}));

export const authRecoveryCodesRelations = relations(authRecoveryCodes, ({ one }) => ({
  user: one(users, {
    fields: [authRecoveryCodes.userId],
    references: [users.id],
  }),
}));

export const userContactsRelations = relations(userContacts, ({ one }) => ({
  user: one(users, {
    fields: [userContacts.userId],
    references: [users.id],
  }),
}));

export const userOnboardingRelations = relations(userOnboarding, ({ one }) => ({
  user: one(users, {
    fields: [userOnboarding.userId],
    references: [users.id],
  }),
}));

export const groupsRelations = relations(groups, ({ one, many }) => ({
  storageObject: one(storageObjects, {
    fields: [groups.backgroundObjectId],
    references: [storageObjects.id],
  }),
  groupMemberships: many(groupMemberships),
  teams: many(teams),
  teamCompatibilityScores: many(teamCompatibilityScores),
}));

export const groupMembershipsRelations = relations(groupMemberships, ({ one, many }) => ({
  group: one(groups, {
    fields: [groupMemberships.groupId],
    references: [groups.id],
  }),
  user: one(users, {
    fields: [groupMemberships.userId],
    references: [users.id],
  }),
  teamAssignments: many(teamAssignments),
}));

export const teamsRelations = relations(teams, ({ one, many }) => ({
  group: one(groups, {
    fields: [teams.groupId],
    references: [groups.id],
  }),
  stages: many(stages),
  teamAnalyses: many(teamAnalyses),
  teamCompatibilityScores: many(teamCompatibilityScores),
  legacyScores: many(legacyScores),
  teamAssignments: many(teamAssignments),
}));

export const stagesRelations = relations(stages, ({ one, many }) => ({
  team: one(teams, {
    fields: [stages.teamId],
    references: [teams.id],
  }),
  tasks: many(tasks),
}));

export const tasksRelations = relations(tasks, ({ one, many }) => ({
  stage: one(stages, {
    fields: [tasks.stageId],
    references: [stages.id],
  }),
  user: one(users, {
    fields: [tasks.assigneeId],
    references: [users.id],
  }),
  taskComments: many(taskComments),
  taskSubmissions: many(taskSubmissions),
  taskAttachments: many(taskAttachments),
}));

export const taskCommentsRelations = relations(taskComments, ({ one }) => ({
  task: one(tasks, {
    fields: [taskComments.taskId],
    references: [tasks.id],
  }),
  user: one(users, {
    fields: [taskComments.authorId],
    references: [users.id],
  }),
}));

export const taskSubmissionsRelations = relations(taskSubmissions, ({ one }) => ({
  task: one(tasks, {
    fields: [taskSubmissions.taskId],
    references: [tasks.id],
  }),
  user: one(users, {
    fields: [taskSubmissions.authorId],
    references: [users.id],
  }),
}));

export const taskAttachmentsRelations = relations(taskAttachments, ({ one }) => ({
  storageObject: one(storageObjects, {
    fields: [taskAttachments.storageObjectId],
    references: [storageObjects.id],
  }),
  task: one(tasks, {
    fields: [taskAttachments.taskId],
    references: [tasks.id],
  }),
  user: one(users, {
    fields: [taskAttachments.uploaderId],
    references: [users.id],
  }),
}));

export const teamAnalysesRelations = relations(teamAnalyses, ({ one }) => ({
  team: one(teams, {
    fields: [teamAnalyses.teamId],
    references: [teams.id],
  }),
  storageObject: one(storageObjects, {
    fields: [teamAnalyses.storageObjectId],
    references: [storageObjects.id],
  }),
}));

export const teamCompatibilityScoresRelations = relations(teamCompatibilityScores, ({ one }) => ({
  group: one(groups, {
    fields: [teamCompatibilityScores.groupId],
    references: [groups.id],
  }),
  user: one(users, {
    fields: [teamCompatibilityScores.userId],
    references: [users.id],
  }),
  team: one(teams, {
    fields: [teamCompatibilityScores.teamId, teamCompatibilityScores.groupId],
    references: [teams.id, teams.groupId],
  }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, {
    fields: [notifications.userId],
    references: [users.id],
  }),
}));

export const issuesRelations = relations(issues, ({ one }) => ({
  sourceDocument: one(sourceDocuments, {
    fields: [issues.sourcePath],
    references: [sourceDocuments.path],
  }),
  storageObject: one(storageObjects, {
    fields: [issues.storageObjectId],
    references: [storageObjects.id],
  }),
}));

export const sourceDocumentsRelations = relations(sourceDocuments, ({ many }) => ({
  issues: many(issues),
  legacyScores: many(legacyScores),
}));

export const legacyScoresRelations = relations(legacyScores, ({ one }) => ({
  sourceDocument: one(sourceDocuments, {
    fields: [legacyScores.sourcePath],
    references: [sourceDocuments.path],
  }),
  team: one(teams, {
    fields: [legacyScores.teamId],
    references: [teams.id],
  }),
  user: one(users, {
    fields: [legacyScores.userId],
    references: [users.id],
  }),
}));

export const historicalTeamAnalysesRelations = relations(historicalTeamAnalyses, ({ one }) => ({
  storageObject: one(storageObjects, {
    fields: [historicalTeamAnalyses.storageObjectId],
    references: [storageObjects.id],
  }),
}));

export const authIdentitiesRelations = relations(authIdentities, ({ one }) => ({
  user: one(users, {
    fields: [authIdentities.userId],
    references: [users.id],
  }),
}));

export const teamAssignmentsRelations = relations(teamAssignments, ({ one }) => ({
  team: one(teams, {
    fields: [teamAssignments.teamId, teamAssignments.groupId],
    references: [teams.id, teams.groupId],
  }),
  membership: one(groupMemberships, {
    fields: [teamAssignments.membershipId, teamAssignments.groupId],
    references: [groupMemberships.id, groupMemberships.groupId],
  }),
}));
