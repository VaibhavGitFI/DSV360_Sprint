"use strict";

const sprintRepo = require("../models/sprintRepo");

function getOrgId(user) {
  return String(user?.org_id || user?.orgId || "");
}

async function listSprints({ catalystApp, user, projectId }) {
  const zcql = catalystApp.zcql();
  const orgId = getOrgId(user);
  const rows = await sprintRepo.list(zcql, { orgId, projectId });
  return sprintRepo.unwrap(rows);
}

async function createSprint({ catalystApp, user, payload }) {
  const datastore = catalystApp.datastore();
  const orgId = getOrgId(user);

  return await sprintRepo.insert(datastore, {
    OrgID: orgId,
    ProjectID: payload.ProjectID || "",
    SprintName: payload.SprintName,
    Goal: payload.Goal || "",
    StartDate: payload.StartDate || "",
    EndDate: payload.EndDate || "",
    Status: payload.Status || "PLANNED",
    IsDeleted: 0,
  });
}

async function getSprintById({ catalystApp, user, id }) {
  const zcql = catalystApp.zcql();
  const orgId = getOrgId(user);
  const rows = await sprintRepo.getById(zcql, { orgId, id });
  const unwrapped = sprintRepo.unwrap(rows);
  return unwrapped?.[0] || null;
}

async function softDeleteSprint({ catalystApp, user, id }) {
  const datastore = catalystApp.datastore();
  const zcql = catalystApp.zcql();
  const orgId = getOrgId(user);

  // Clear SprintID from all stories in this sprint (move to backlog, don't delete)
  try {
    const storyRepo = require("../models/storyRepo");
    const storiesRaw = await storyRepo.list(zcql, { orgId, projectId: "" });
    const allStories = storyRepo.unwrap(storiesRaw);
    const sprintStories = allStories.filter((s) => s.SprintID === String(id));
    for (const story of sprintStories) {
      await storyRepo.update(datastore, story.ROWID, { SprintID: "" });
    }
  } catch (err) {
    console.warn("[sprintService] Failed to clear SprintID from stories:", err?.message);
    throw new Error("Cannot delete sprint: failed to move stories to backlog");
  }

  return await sprintRepo.softDelete(datastore, { orgId, id });
}

async function updateSprint({ catalystApp, user, sprintId, payload }) {
  const datastore = catalystApp.datastore();
  const zcql = catalystApp.zcql();
  const orgId = getOrgId(user);

  // Verify ownership before update
  const existing = sprintRepo.unwrap(await sprintRepo.getById(zcql, { orgId, id: sprintId }));
  if (!existing.length) throw new Error("Sprint not found or access denied");

  const patch = {};
  if (payload.SprintName !== undefined) patch.SprintName = payload.SprintName;
  if (payload.Goal !== undefined) patch.Goal = payload.Goal;
  if (payload.StartDate !== undefined) patch.StartDate = payload.StartDate;
  if (payload.EndDate !== undefined) patch.EndDate = payload.EndDate;
  if (payload.Status !== undefined) patch.Status = payload.Status;

  patch.IsDeleted = 0;

  return await sprintRepo.update(datastore, String(sprintId), patch);
}

/**
 * Complete a sprint — marks it COMPLETED and returns incomplete stories
 * so the frontend can offer to move them to the next sprint or backlog.
 */
async function completeSprint({ catalystApp, user, sprintId, carryOverSprintId }) {
  const datastore = catalystApp.datastore();
  const zcql = catalystApp.zcql();
  const orgId = getOrgId(user);

  const existing = sprintRepo.unwrap(await sprintRepo.getById(zcql, { orgId, id: sprintId }));
  if (!existing.length) throw new Error("Sprint not found or access denied");

  const storyRepo = require("../models/storyRepo");
  const storiesRaw = await storyRepo.list(zcql, { orgId, projectId: existing[0].ProjectID || "" });
  const allStories = storyRepo.unwrap(storiesRaw);
  const sprintStories = allStories.filter((s) => s.SprintID === String(sprintId));

  const DONE = new Set(["DONE", "CLOSED", "UAT_APPROVED_BY_CLIENT"]);
  const completed = sprintStories.filter((s) => DONE.has(s.Status));
  const incomplete = sprintStories.filter((s) => !DONE.has(s.Status));

  // Move incomplete stories to carry-over sprint or backlog
  const targetSprintId = carryOverSprintId || "";
  for (const story of incomplete) {
    const patch = { SprintID: targetSprintId };
    if (!targetSprintId) patch.Status = "BACKLOG";
    await storyRepo.update(datastore, story.ROWID, patch);
  }

  // Mark sprint as COMPLETED
  await sprintRepo.update(datastore, String(sprintId), { Status: "COMPLETED" });

  return {
    completedStories: completed.length,
    incompleteStories: incomplete.length,
    carriedOverTo: targetSprintId || "BACKLOG",
    totalPoints: sprintStories.reduce((s, st) => s + Number(st.Points || 0), 0),
    completedPoints: completed.reduce((s, st) => s + Number(st.Points || 0), 0),
  };
}

/**
 * Start a sprint — marks it ACTIVE. Only one sprint can be ACTIVE per project.
 */
async function startSprint({ catalystApp, user, sprintId }) {
  const datastore = catalystApp.datastore();
  const zcql = catalystApp.zcql();
  const orgId = getOrgId(user);

  const existing = sprintRepo.unwrap(await sprintRepo.getById(zcql, { orgId, id: sprintId }));
  if (!existing.length) throw new Error("Sprint not found or access denied");

  const sprint = existing[0];
  if (sprint.Status === "ACTIVE") throw new Error("Sprint is already active");

  // Deactivate any currently active sprint in the same project
  const projectId = sprint.ProjectID || "";
  if (projectId) {
    const allSprints = sprintRepo.unwrap(await sprintRepo.list(zcql, { orgId, projectId }));
    for (const s of allSprints) {
      if (s.Status === "ACTIVE" && s.ROWID !== String(sprintId)) {
        await sprintRepo.update(datastore, s.ROWID, { Status: "COMPLETED" });
      }
    }
  }

  await sprintRepo.update(datastore, String(sprintId), { Status: "ACTIVE" });
  return { status: "ACTIVE" };
}

module.exports = {
  listSprints,
  createSprint,
  getSprintById,
  softDeleteSprint,
  updateSprint,
  completeSprint,
  startSprint,
};
