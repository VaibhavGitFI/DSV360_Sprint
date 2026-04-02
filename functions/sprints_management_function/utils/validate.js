// functions/sprints_management_function/utils/validate.js
"use strict";

/**
 * Lightweight payload validators + normalizers
 * Convention:
 *  - returns { ok: boolean, errors: string[], normalized: object }
 *  - never throws
 */

const { SPRINT_STATUSES } = require("./constants");

const PRIORITIES = new Set(["CRITICAL", "HIGH", "MEDIUM", "LOW"]);
const STORY_STATUSES = new Set([
  // Legacy statuses (backward compat)
  "BACKLOG", "TODO", "IN_PROGRESS", "CODE_REVIEW", "QA", "BLOCKED", "DONE",
  // New statuses
  "NOT_STARTED", "WIP", "UNDER_INTERNAL_TESTING",
  "PENDING_FROM_ZOHO", "PENDING_FROM_CLIENT",
  "RELEASED_FOR_UAT", "UAT_APPROVED_BY_CLIENT", "CLOSED",
]);

const isNonEmptyString = (v) => typeof v === "string" && v.trim().length > 0;

const toStr = (v) => (v === null || v === undefined ? "" : String(v));
const toTrim = (v) => toStr(v).trim();

const toInt = (v, def = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : def;
};

const isHexColor = (v) => /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(String(v || ""));

// Field length limits — silently truncate, never reject
const MAX_TITLE = 500;
const MAX_DESC = 5000;
const MAX_REMARKS = 2000;
const MAX_GENERAL = 255;

const enforceMaxLength = (str, maxLen) => {
  const s = String(str || "");
  return s.length > maxLen ? s.substring(0, maxLen) : s;
};

const clampInt = (val, min, max, fallback = 0) => {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.trunc(n)));
};

const clampHours = (val) => {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(9999, n));
};

const toYYYYMMDD = (v) => {
  if (!v) return "";
  const s = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  // DD/MM/YYYY -> YYYY-MM-DD
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
    const [dd, mm, yyyy] = s.split("/");
    return `${yyyy}-${mm}-${dd}`;
  }

  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }

  return "";
};

function result(ok, errors, normalized) {
  return { ok, errors, normalized };
}

function validateCreateMilestonePayload(body) {
  const errors = [];
  const Title = enforceMaxLength(toTrim(body?.Title), MAX_TITLE);
  const ProjectID = toTrim(body?.ProjectID);
  const Description = enforceMaxLength(toTrim(body?.Description), MAX_DESC);
  const DueDate = toYYYYMMDD(body?.DueDate);

  if (!isNonEmptyString(Title)) errors.push("Title is required");

  return result(errors.length === 0, errors, {
    ProjectID,
    Title,
    Description,
    DueDate,
  });
}

function validateCreateEpicPayload(body) {
  const errors = [];
  const Title = enforceMaxLength(toTrim(body?.Title), MAX_TITLE);
  const ProjectID = toTrim(body?.ProjectID);
  const MilestoneID = toTrim(body?.MilestoneID);
  const Description = enforceMaxLength(toTrim(body?.Description), MAX_DESC);
  const ColorRaw = toTrim(body?.Color);
  const Color = isHexColor(ColorRaw) ? ColorRaw : "#2563eb";

  if (!isNonEmptyString(MilestoneID)) errors.push("MilestoneID is required");
  if (!isNonEmptyString(Title)) errors.push("Title is required");

  return result(errors.length === 0, errors, {
    ProjectID,
    MilestoneID,
    Title,
    Description,
    Color,
  });
}

function validateCreateStoryPayload(body) {
  const errors = [];
  const Title = enforceMaxLength(toTrim(body?.Title), MAX_TITLE);
  const ProjectID = toTrim(body?.ProjectID);
  const EpicID = toTrim(body?.EpicID);
  const SprintID = toTrim(body?.SprintID); // optional
  const Description = enforceMaxLength(toTrim(body?.Description), MAX_DESC);
  const Points = clampInt(body?.Points, 0, 999);
  const PriorityRaw = toTrim(body?.Priority).toUpperCase();
  const StatusRaw = toTrim(body?.Status).toUpperCase();
  const AssigneeID = toTrim(body?.AssigneeID); // optional

  const Priority = PRIORITIES.has(PriorityRaw) ? PriorityRaw : "MEDIUM";
  const Status = STORY_STATUSES.has(StatusRaw) ? StatusRaw : "NOT_STARTED";

  // 9 new optional fields
  const GroupName = enforceMaxLength(toTrim(body?.GroupName), MAX_GENERAL);
  const RequirementType = enforceMaxLength(toTrim(body?.RequirementType), MAX_GENERAL);
  const BillingType = enforceMaxLength(toTrim(body?.BillingType), MAX_GENERAL);
  const PrimaryOwnership = toTrim(body?.PrimaryOwnership);
  const SecondaryOwnership = toTrim(body?.SecondaryOwnership);
  const FIRemarks = enforceMaxLength(toTrim(body?.FIRemarks), MAX_REMARKS);
  const ClientRemarks = enforceMaxLength(toTrim(body?.ClientRemarks), MAX_REMARKS);
  const ZohoProductName = enforceMaxLength(toTrim(body?.ZohoProductName), MAX_GENERAL);
  const ModuleName = enforceMaxLength(toTrim(body?.ModuleName), MAX_GENERAL);

  if (!isNonEmptyString(EpicID)) errors.push("EpicID is required");
  if (!isNonEmptyString(Title)) errors.push("Title is required");

  return result(errors.length === 0, errors, {
    ProjectID,
    EpicID,
    SprintID,
    Title,
    Description,
    Points,
    Priority,
    Status,
    AssigneeID,
    GroupName,
    RequirementType,
    BillingType,
    PrimaryOwnership,
    SecondaryOwnership,
    FIRemarks,
    ClientRemarks,
    ZohoProductName,
    ModuleName,
  });
}

/**
 * Optional: if your sprintController expects this, it’s here.
 * If not used, harmless.
 */
function validateCreateSprintPayload(body) {
  const errors = [];
  const ProjectID = toTrim(body?.ProjectID);
  const SprintName = enforceMaxLength(toTrim(body?.SprintName), MAX_TITLE);
  const Goal = enforceMaxLength(toTrim(body?.Goal), MAX_DESC);
  const StartDate = toYYYYMMDD(body?.StartDate);
  const EndDate = toYYYYMMDD(body?.EndDate);
  const StatusRaw = toTrim(body?.Status).toUpperCase() || "ACTIVE";
  const Status = SPRINT_STATUSES.has(StatusRaw) ? StatusRaw : "ACTIVE";

  if (!isNonEmptyString(SprintName)) errors.push("SprintName is required");
  if (StartDate && EndDate) {
    // simple lexical compare works for YYYY-MM-DD
    if (EndDate < StartDate) errors.push("EndDate cannot be before StartDate");
  }

  return result(errors.length === 0, errors, {
    ProjectID,
    SprintName,
    Goal,
    StartDate,
    EndDate,
    Status,
  });
}

function validateUpdateStoryPayload(body) {
  const errors = [];
  const normalized = {};

  // Optional fields (only apply if provided)
  if (body?.Title !== undefined) normalized.Title = enforceMaxLength(toTrim(body.Title), MAX_TITLE);
  if (body?.Description !== undefined) normalized.Description = enforceMaxLength(toTrim(body.Description), MAX_DESC);

  if (body?.EpicID !== undefined) normalized.EpicID = toTrim(body.EpicID);
  if (body?.SprintID !== undefined) normalized.SprintID = toTrim(body.SprintID);
  if (body?.AssigneeID !== undefined) normalized.AssigneeID = toTrim(body.AssigneeID);

  if (body?.Points !== undefined) normalized.Points = clampInt(body.Points, 0, 999);

  // Priority can come as Priority or Priorityy
  if (body?.Priority !== undefined || body?.Priorityy !== undefined) {
    const prRaw = toTrim(body?.Priorityy ?? body?.Priority).toUpperCase();
    normalized.Priority = PRIORITIES.has(prRaw) ? prRaw : "MEDIUM";
  }

  if (body?.Status !== undefined) {
    const stRaw = toTrim(body.Status).toUpperCase();
    if (!STORY_STATUSES.has(stRaw)) errors.push(`Invalid Status: ${stRaw}`);
    else normalized.Status = stRaw;
  }

  // 9 new optional fields
  if (body?.GroupName !== undefined) normalized.GroupName = enforceMaxLength(toTrim(body.GroupName), MAX_GENERAL);
  if (body?.RequirementType !== undefined) normalized.RequirementType = enforceMaxLength(toTrim(body.RequirementType), MAX_GENERAL);
  if (body?.BillingType !== undefined) normalized.BillingType = enforceMaxLength(toTrim(body.BillingType), MAX_GENERAL);
  if (body?.PrimaryOwnership !== undefined) normalized.PrimaryOwnership = toTrim(body.PrimaryOwnership);
  if (body?.SecondaryOwnership !== undefined) normalized.SecondaryOwnership = toTrim(body.SecondaryOwnership);
  if (body?.FIRemarks !== undefined) normalized.FIRemarks = enforceMaxLength(toTrim(body.FIRemarks), MAX_REMARKS);
  if (body?.ClientRemarks !== undefined) normalized.ClientRemarks = enforceMaxLength(toTrim(body.ClientRemarks), MAX_REMARKS);
  if (body?.ZohoProductName !== undefined) normalized.ZohoProductName = enforceMaxLength(toTrim(body.ZohoProductName), MAX_GENERAL);
  if (body?.ModuleName !== undefined) normalized.ModuleName = enforceMaxLength(toTrim(body.ModuleName), MAX_GENERAL);

  // Prevent empty PATCH
  if (Object.keys(normalized).length === 0) {
    errors.push("No updatable fields provided");
  }

  return result(errors.length === 0, errors, normalized);
}


function validateUpdateSprintPayload(body) {
  const errors = [];
  const normalized = {};

  if (body?.SprintName !== undefined) normalized.SprintName = enforceMaxLength(toTrim(body.SprintName), MAX_TITLE);
  if (body?.Goal !== undefined) normalized.Goal = enforceMaxLength(toTrim(body.Goal), MAX_DESC);
  if (body?.StartDate !== undefined) normalized.StartDate = toYYYYMMDD(body.StartDate);
  if (body?.EndDate !== undefined) normalized.EndDate = toYYYYMMDD(body.EndDate);
  if (body?.Status !== undefined) {
    const stRaw = toTrim(body.Status).toUpperCase();
    if (!SPRINT_STATUSES.has(stRaw)) errors.push(`Invalid sprint Status: ${stRaw}. Must be one of: ${[...SPRINT_STATUSES].join(", ")}`);
    else normalized.Status = stRaw;
  }

  if (normalized.StartDate && normalized.EndDate && normalized.EndDate < normalized.StartDate) {
    errors.push("EndDate cannot be before StartDate");
  }

  if (Object.keys(normalized).length === 0) {
    errors.push("No updatable fields provided");
  }

  return result(errors.length === 0, errors, normalized);
}

function validateUpdateMilestonePayload(body) {
  const errors = [];
  const normalized = {};

  if (body?.Title !== undefined) normalized.Title = enforceMaxLength(toTrim(body.Title), MAX_TITLE);
  if (body?.Description !== undefined) normalized.Description = enforceMaxLength(toTrim(body.Description), MAX_DESC);
  if (body?.DueDate !== undefined) normalized.DueDate = toYYYYMMDD(body.DueDate);

  if (Object.keys(normalized).length === 0) {
    errors.push("No updatable fields provided");
  }

  return result(errors.length === 0, errors, normalized);
}

function validateUpdateEpicPayload(body) {
  const errors = [];
  const normalized = {};

  if (body?.Title !== undefined) normalized.Title = enforceMaxLength(toTrim(body.Title), MAX_TITLE);
  if (body?.Description !== undefined) normalized.Description = enforceMaxLength(toTrim(body.Description), MAX_DESC);
  if (body?.MilestoneID !== undefined) normalized.MilestoneID = toTrim(body.MilestoneID);
  if (body?.Color !== undefined) {
    const c = toTrim(body.Color);
    normalized.Color = isHexColor(c) ? c : "#2563eb";
  }

  if (Object.keys(normalized).length === 0) {
    errors.push("No updatable fields provided");
  }

  return result(errors.length === 0, errors, normalized);
}

function validateCreateTaskPayload(body) {
  const errors = [];
  const Title = enforceMaxLength(toTrim(body?.Title), MAX_TITLE);
  const StoryID = toTrim(body?.StoryID);
  const ProjectID = toTrim(body?.ProjectID);
  const Description = enforceMaxLength(toTrim(body?.Description), MAX_DESC);
  const StatusRaw = toTrim(body?.Status).toUpperCase();
  const Status = STORY_STATUSES.has(StatusRaw) ? StatusRaw : "NOT_STARTED";
  const EstimatedHours = clampHours(body?.EstimatedHours);
  const AssigneeID = toTrim(body?.AssigneeID);
  const DueDate = toYYYYMMDD(body?.DueDate);

  if (!isNonEmptyString(Title)) errors.push("Title is required");
  if (!isNonEmptyString(StoryID)) errors.push("StoryID is required");

  return result(errors.length === 0, errors, {
    ProjectID,
    StoryID,
    Title,
    Description,
    Status,
    EstimatedHours,
    AssigneeID,
    DueDate,
  });
}

function validateUpdateTaskPayload(body) {
  const errors = [];
  const normalized = {};

  if (body?.Title !== undefined) normalized.Title = enforceMaxLength(toTrim(body.Title), MAX_TITLE);
  if (body?.Description !== undefined) normalized.Description = enforceMaxLength(toTrim(body.Description), MAX_DESC);
  if (body?.StoryID !== undefined) normalized.StoryID = toTrim(body.StoryID);
  if (body?.AssigneeID !== undefined) normalized.AssigneeID = toTrim(body.AssigneeID);
  if (body?.EstimatedHours !== undefined) normalized.EstimatedHours = clampHours(body.EstimatedHours);
  if (body?.DueDate !== undefined) normalized.DueDate = toYYYYMMDD(body.DueDate);

  if (body?.Status !== undefined) {
    const stRaw = toTrim(body.Status).toUpperCase();
    if (!STORY_STATUSES.has(stRaw)) errors.push(`Invalid Status: ${stRaw}`);
    else normalized.Status = stRaw;
  }

  if (Object.keys(normalized).length === 0) {
    errors.push("No updatable fields provided");
  }

  return result(errors.length === 0, errors, normalized);
}

function validateCreateSubTaskPayload(body) {
  const errors = [];
  const Title = enforceMaxLength(toTrim(body?.Title), MAX_TITLE);
  const TaskID = toTrim(body?.TaskID);
  const StoryID = toTrim(body?.StoryID);
  const ProjectID = toTrim(body?.ProjectID);
  const Description = enforceMaxLength(toTrim(body?.Description), MAX_DESC);
  const StatusRaw = toTrim(body?.Status).toUpperCase();
  const Status = STORY_STATUSES.has(StatusRaw) ? StatusRaw : "NOT_STARTED";
  const EstimatedHours = clampHours(body?.EstimatedHours);
  const AssigneeID = toTrim(body?.AssigneeID);
  const DueDate = toYYYYMMDD(body?.DueDate);

  if (!isNonEmptyString(Title)) errors.push("Title is required");
  if (!isNonEmptyString(TaskID)) errors.push("TaskID is required");
  if (!isNonEmptyString(StoryID)) errors.push("StoryID is required");

  return result(errors.length === 0, errors, {
    ProjectID,
    TaskID,
    StoryID,
    Title,
    Description,
    Status,
    EstimatedHours,
    AssigneeID,
    DueDate,
  });
}

function validateUpdateSubTaskPayload(body) {
  const errors = [];
  const normalized = {};

  if (body?.Title !== undefined) normalized.Title = enforceMaxLength(toTrim(body.Title), MAX_TITLE);
  if (body?.Description !== undefined) normalized.Description = enforceMaxLength(toTrim(body.Description), MAX_DESC);
  if (body?.AssigneeID !== undefined) normalized.AssigneeID = toTrim(body.AssigneeID);
  if (body?.EstimatedHours !== undefined) normalized.EstimatedHours = clampHours(body.EstimatedHours);
  if (body?.DueDate !== undefined) normalized.DueDate = toYYYYMMDD(body.DueDate);

  if (body?.Status !== undefined) {
    const stRaw = toTrim(body.Status).toUpperCase();
    if (!STORY_STATUSES.has(stRaw)) errors.push(`Invalid Status: ${stRaw}`);
    else normalized.Status = stRaw;
  }

  if (Object.keys(normalized).length === 0) {
    errors.push("No updatable fields provided");
  }

  return result(errors.length === 0, errors, normalized);
}

module.exports = {
  validateCreateMilestonePayload,
  validateCreateEpicPayload,
  validateCreateStoryPayload,
  validateCreateSprintPayload,
  validateUpdateStoryPayload,
  validateUpdateSprintPayload,
  validateUpdateMilestonePayload,
  validateUpdateEpicPayload,
  validateCreateTaskPayload,
  validateUpdateTaskPayload,
  validateCreateSubTaskPayload,
  validateUpdateSubTaskPayload,
};

