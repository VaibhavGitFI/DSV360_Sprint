"use strict";

const milestoneRepo = require("../models/milestoneRepo");
const epicRepo = require("../models/epicRepo");
const storyRepo = require("../models/storyRepo");
const taskRepo = require("../models/taskRepo");
const subTaskRepo = require("../models/subTaskRepo");
const { sendAssignmentEmail } = require("./notificationService");

function getOrgId(user) {
  return String(user?.org_id || user?.orgId || "");
}

/**
 * Phase 1: normalize story priority
 * - DB column remains Priorityy
 * - API response exposes Priority only
 * - Priorityy is removed from response to prevent frontend coupling
 */
function normalizeStory(row) {
  if (!row || typeof row !== "object") return row;

  const Priority = row.Priorityy ?? row.Priority ?? "MEDIUM";
  const normalized = {
    ...row,
    Priority,
    GroupName: row.GroupName || "",
    RequirementType: row.RequirementType || "",
    BillingType: row.BillingType || "",
    PrimaryOwnership: row.PrimaryOwnership || "",
    SecondaryOwnership: row.SecondaryOwnership || "",
    FIRemarks: row.FIRemarks || "",
    ClientRemarks: row.ClientRemarks || "",
    ZohoProductName: row.ZohoProductName || "",
    ModuleName: row.ModuleName || "",
  };

  // Never expose datastore-specific column name
  delete normalized.Priorityy;

  return normalized;
}

async function listHierarchy({ catalystApp, user, projectId, page, limit }) {
  const orgId = getOrgId(user);
  if (!orgId) throw new Error("OrgID not found on user session");

  const zcql = catalystApp.zcql();

  // Wrap each query so a missing table returns [] instead of crashing all queries
  const safeQuery = (fn) =>
    fn.catch((err) => {
      console.warn("Hierarchy query skipped (table may not exist):", err?.message || err);
      return [];
    });

  // Milestones and epics are always fetched fully (small datasets)
  // Stories support pagination
  const storyLimit = limit > 0 ? limit : 0;
  const storyOffset = storyLimit > 0 && page > 1 ? (page - 1) * storyLimit : 0;

  const fetchList = [
    safeQuery(milestoneRepo.list(zcql, { orgId, projectId: projectId || "" })),
    safeQuery(epicRepo.list(zcql, { orgId, projectId: projectId || "" })),
    safeQuery(storyRepo.list(zcql, { orgId, projectId: projectId || "", limit: storyLimit, offset: storyOffset })),
  ];

  // Fetch total count in parallel when paginating
  if (storyLimit > 0) {
    fetchList.push(storyRepo.count(zcql, { orgId, projectId: projectId || "" }).catch(() => 0));
  }

  const results = await Promise.all(fetchList);
  const [milestonesRaw, epicsRaw, storiesRaw] = results;
  const totalStories = storyLimit > 0 ? (results[3] || 0) : 0;

  const milestones = milestoneRepo.unwrap(milestonesRaw);
  const epics = epicRepo.unwrap(epicsRaw);
  const stories = storyRepo.unwrap(storiesRaw).map(normalizeStory);

  // Batch-fetch tasks and subtasks for the returned stories only
  const storyIds = stories.map((s) => s.ROWID);
  let tasks = [];
  let subTasks = [];

  if (storyIds.length > 0) {
    const [tasksRaw, subTasksRaw] = await Promise.all([
      safeQuery(taskRepo.listByStoryIds(zcql, { orgId, storyIds })),
      safeQuery(subTaskRepo.listByStoryIds(zcql, { orgId, storyIds })),
    ]);
    tasks = taskRepo.unwrap(tasksRaw);
    subTasks = subTaskRepo.unwrap(subTasksRaw);
  }

  const response = { milestones, epics, stories, tasks, subTasks };

  if (storyLimit > 0) {
    response.pagination = {
      page: page || 1,
      limit: storyLimit,
      total: totalStories,
      hasMore: storyOffset + stories.length < totalStories,
    };
  }

  return response;
}

async function createMilestone({ catalystApp, user, payload }) {
  const orgId = getOrgId(user);
  if (!orgId) throw new Error("OrgID not found on user session");

  const datastore = catalystApp.datastore();

  return await milestoneRepo.insert(datastore, {
    OrgID: orgId,
    ProjectID: payload.ProjectID || "",
    Title: payload.Title,
    Description: payload.Description || "",
    DueDate: payload.DueDate || "",
    IsDeleted: 0,
  });
}

async function createEpic({ catalystApp, user, payload }) {
  const orgId = getOrgId(user);
  if (!orgId) throw new Error("OrgID not found on user session");

  const datastore = catalystApp.datastore();

  return await epicRepo.insert(datastore, {
    OrgID: orgId,
    ProjectID: payload.ProjectID || "",
    MilestoneID: payload.MilestoneID,
    Title: payload.Title,
    Description: payload.Description || "",
    Color: payload.Color || "#243859",
    IsDeleted: 0,
  });
}

async function createStory({ catalystApp, user, payload }) {
  const orgId = getOrgId(user);
  if (!orgId) throw new Error("OrgID not found on user session");

  const datastore = catalystApp.datastore();

  const result = await storyRepo.insert(datastore, {
    OrgID: orgId,
    ProjectID: payload.ProjectID || "",
    EpicID: payload.EpicID,
    SprintID: payload.SprintID || "",
    Title: payload.Title,
    Description: payload.Description || "",
    Points: Number(payload.Points || 0),

    // Phase 1 input contract:
    // accept Priorityy or Priority, store in Priorityy
    Priorityy: payload.Priorityy || payload.Priority || "MEDIUM",

    Status: payload.Status || "NOT_STARTED",
    AssigneeID: payload.AssigneeID || "",
    GroupName: payload.GroupName || "",
    RequirementType: payload.RequirementType || "",
    BillingType: payload.BillingType || "",
    PrimaryOwnership: payload.PrimaryOwnership || "",
    SecondaryOwnership: payload.SecondaryOwnership || "",
    FIRemarks: payload.FIRemarks || "",
    ClientRemarks: payload.ClientRemarks || "",
    ZohoProductName: payload.ZohoProductName || "",
    ModuleName: payload.ModuleName || "",
    IsDeleted: 0,
  });

  if (payload.AssigneeID) {
    const assignerName = `${user?.first_name || ""} ${user?.last_name || ""}`.trim() || undefined;
    sendAssignmentEmail(catalystApp, {
      assigneeId: payload.AssigneeID,
      itemType: "Story",
      title: payload.Title,
      status: payload.Status || "NOT_STARTED",
      dueDate: payload.DueDate || "",
      assignerName,
      projectName: payload.ProjectName || "",
      priority: payload.Priority || "MEDIUM",
      description: payload.Description || "",
    }).catch((err) => console.warn("[hierarchyService] Notification failed:", err?.message));
  }

  return result;
}

async function updateStory({ catalystApp, user, storyId, payload }) {
  const orgId = getOrgId(user);
  if (!orgId) throw new Error("OrgID not found on user session");

  const datastore = catalystApp.datastore();
  const zcql = catalystApp.zcql();

  // Verify ownership before update
  const existing = storyRepo.unwrap(await storyRepo.getById(zcql, { orgId, id: storyId }));
  if (!existing.length) throw new Error("Story not found or access denied");

  // Map API payload into datastore column names
  const patch = {};

  if (payload.Title !== undefined) patch.Title = payload.Title;
  if (payload.Description !== undefined) patch.Description = payload.Description;
  if (payload.EpicID !== undefined) patch.EpicID = payload.EpicID;
  if (payload.SprintID !== undefined) patch.SprintID = payload.SprintID;
  if (payload.AssigneeID !== undefined) patch.AssigneeID = payload.AssigneeID;
  if (payload.Points !== undefined) patch.Points = Number(payload.Points || 0);
  if (payload.Status !== undefined) patch.Status = payload.Status;

  // Priority: store into Priorityy (datastore column)
  if (payload.Priority !== undefined) patch.Priorityy = payload.Priority;

  // 9 new fields
  if (payload.GroupName !== undefined) patch.GroupName = payload.GroupName;
  if (payload.RequirementType !== undefined) patch.RequirementType = payload.RequirementType;
  if (payload.BillingType !== undefined) patch.BillingType = payload.BillingType;
  if (payload.PrimaryOwnership !== undefined) patch.PrimaryOwnership = payload.PrimaryOwnership;
  if (payload.SecondaryOwnership !== undefined) patch.SecondaryOwnership = payload.SecondaryOwnership;
  if (payload.FIRemarks !== undefined) patch.FIRemarks = payload.FIRemarks;
  if (payload.ClientRemarks !== undefined) patch.ClientRemarks = payload.ClientRemarks;
  if (payload.ZohoProductName !== undefined) patch.ZohoProductName = payload.ZohoProductName;
  if (payload.ModuleName !== undefined) patch.ModuleName = payload.ModuleName;

  // Always ensure row is not deleted
  patch.IsDeleted = 0;

  const updated = await storyRepo.update(datastore, String(storyId), patch);

  if (payload.AssigneeID !== undefined && payload.AssigneeID) {
    const assignerName = `${user?.first_name || ""} ${user?.last_name || ""}`.trim() || undefined;
    sendAssignmentEmail(catalystApp, {
      assigneeId: payload.AssigneeID,
      itemType: "Story",
      title: payload.Title || "",
      status: payload.Status || "",
      dueDate: payload.DueDate || "",
      assignerName,
      priority: payload.Priority || "",
    }).catch((err) => console.warn("[hierarchyService] Notification failed:", err?.message));
  }

  // return normalized shape for frontend
  const updatedRow = updated?.data || updated;
  return normalizeStory(updatedRow);
}

async function updateMilestone({ catalystApp, user, milestoneId, payload }) {
  const orgId = getOrgId(user);
  if (!orgId) throw new Error("OrgID not found on user session");
  const datastore = catalystApp.datastore();
  const zcql = catalystApp.zcql();

  // Verify ownership before update
  const existing = milestoneRepo.unwrap(await milestoneRepo.getById(zcql, { orgId, id: milestoneId }));
  if (!existing.length) throw new Error("Milestone not found or access denied");

  const patch = {};
  if (payload.Title !== undefined) patch.Title = payload.Title;
  if (payload.Description !== undefined) patch.Description = payload.Description;
  if (payload.DueDate !== undefined) patch.DueDate = payload.DueDate;
  patch.IsDeleted = 0;
  return await milestoneRepo.update(datastore, String(milestoneId), patch);
}

async function softDeleteMilestone({ catalystApp, user, milestoneId }) {
  const orgId = getOrgId(user);
  if (!orgId) throw new Error("OrgID not found on user session");
  const datastore = catalystApp.datastore();
  const zcql = catalystApp.zcql();

  // Cascade: soft-delete all epics under this milestone (which cascade to stories → tasks → subtasks)
  try {
    const epicsRaw = await epicRepo.list(zcql, { orgId, projectId: "" });
    const allEpics = epicRepo.unwrap(epicsRaw);
    const childEpics = allEpics.filter((e) => e.MilestoneID === String(milestoneId));
    for (const epic of childEpics) {
      await softDeleteEpic({ catalystApp, user, epicId: epic.ROWID });
    }
  } catch (err) {
    console.warn("[hierarchyService] Cascade delete for milestone epics failed:", err?.message);
  }

  return await milestoneRepo.softDelete(datastore, { orgId, id: milestoneId });
}

async function updateEpic({ catalystApp, user, epicId, payload }) {
  const orgId = getOrgId(user);
  if (!orgId) throw new Error("OrgID not found on user session");
  const datastore = catalystApp.datastore();
  const zcql = catalystApp.zcql();

  // Verify ownership before update
  const existing = epicRepo.unwrap(await epicRepo.getById(zcql, { orgId, id: epicId }));
  if (!existing.length) throw new Error("Epic not found or access denied");

  const patch = {};
  if (payload.Title !== undefined) patch.Title = payload.Title;
  if (payload.Description !== undefined) patch.Description = payload.Description;
  if (payload.MilestoneID !== undefined) patch.MilestoneID = payload.MilestoneID;
  if (payload.Color !== undefined) patch.Color = payload.Color;
  patch.IsDeleted = 0;
  return await epicRepo.update(datastore, String(epicId), patch);
}

async function softDeleteEpic({ catalystApp, user, epicId }) {
  const orgId = getOrgId(user);
  if (!orgId) throw new Error("OrgID not found on user session");
  const datastore = catalystApp.datastore();
  const zcql = catalystApp.zcql();

  // Cascade: soft-delete all stories under this epic (which cascades to tasks/subtasks)
  try {
    const storiesRaw = await storyRepo.list(zcql, { orgId, projectId: "" });
    const allStories = storyRepo.unwrap(storiesRaw);
    const childStories = allStories.filter((s) => String(s.EpicID) === String(epicId));
    for (const s of childStories) {
      await softDeleteStory({ catalystApp, user, storyId: s.ROWID });
    }
  } catch (err) {
    console.warn("[hierarchyService] Cascade delete for epic stories failed:", err?.message);
  }

  return await epicRepo.softDelete(datastore, { orgId, id: epicId });
}

async function softDeleteStory({ catalystApp, user, storyId }) {
  const orgId = getOrgId(user);
  if (!orgId) throw new Error("OrgID not found on user session");
  const datastore = catalystApp.datastore();
  const zcql = catalystApp.zcql();

  // Cascade: soft-delete all tasks and subtasks under this story
  try {
    const tasksRaw = await taskRepo.listByStoryIds(zcql, { orgId, storyIds: [storyId] });
    const tasks = taskRepo.unwrap(tasksRaw);
    for (const t of tasks) {
      // Soft-delete subtasks of this task
      const subsRaw = await subTaskRepo.listByTaskIds(zcql, { orgId, taskIds: [t.ROWID] });
      const subs = subTaskRepo.unwrap(subsRaw);
      for (const st of subs) {
        await subTaskRepo.softDelete(datastore, { orgId, id: st.ROWID });
      }
      await taskRepo.softDelete(datastore, { orgId, id: t.ROWID });
    }
  } catch (err) {
    console.warn("[hierarchyService] Cascade delete for story tasks failed:", err?.message);
  }

  return await storyRepo.softDelete(datastore, { orgId, id: storyId });
}

module.exports = {
  listHierarchy,
  createMilestone,
  createEpic,
  createStory,
  updateStory,
  updateMilestone,
  softDeleteMilestone,
  updateEpic,
  softDeleteEpic,
  softDeleteStory,
};

