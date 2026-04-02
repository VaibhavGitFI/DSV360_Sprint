"use strict";

// Role names that have write access to sprint management
const SPRINT_ADMIN_ROLES = new Set(["Admin", "Super Admin", "Manager", "Team Lead"]);

// Valid sprint statuses
const SPRINT_STATUSES = new Set(["PLANNED", "ACTIVE", "COMPLETED", "CANCELLED"]);

module.exports = {
  TABLE_SPRINTS: "Sprints",
  TABLE_MILESTONES: "Milestones",
  TABLE_EPICS: "Epics",
  TABLE_STORIES: "Stories",
  TABLE_STORY_TASKS: "StoryTask",
  TABLE_STORY_SUBTASKS: "StorySubTask",
  SPRINT_ADMIN_ROLES,
  SPRINT_STATUSES,
};
