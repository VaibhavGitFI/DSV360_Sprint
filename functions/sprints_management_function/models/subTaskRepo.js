"use strict";

const { TABLE_STORY_SUBTASKS } = require("../utils/constants");

function escapeZcqlString(value) {
  return String(value ?? "").replace(/'/g, "''");
}

function unwrap(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => {
    const k = Object.keys(r || {});
    return k.length === 1 && typeof r[k[0]] === "object" ? r[k[0]] : r;
  });
}

async function list(zcql, { orgId, taskId }) {
  const org = escapeZcqlString(orgId);

  const where = [
    `OrgID='${org}'`,
    `(IsDeleted IS NULL OR IsDeleted=0 OR IsDeleted='0')`,
  ];

  if (taskId) where.push(`TaskID='${escapeZcqlString(taskId)}'`);

  const query = `
    SELECT ROWID, OrgID, ProjectID, TaskID, StoryID, Title, Description, Status, EstimatedHours, AssigneeID, DueDate, IsDeleted, CREATEDTIME, MODIFIEDTIME
    FROM ${TABLE_STORY_SUBTASKS}
    WHERE ${where.join(" AND ")}
    ORDER BY CREATEDTIME ASC
  `;

  return await zcql.executeZCQLQuery(query);
}

async function listByTaskIds(zcql, { orgId, taskIds }) {
  if (!taskIds || taskIds.length === 0) return [];
  const org = escapeZcqlString(orgId);

  // Batch IN clauses in chunks of 100 to avoid ZCQL query size limits
  const BATCH = 100;
  const results = [];
  for (let i = 0; i < taskIds.length; i += BATCH) {
    const chunk = taskIds.slice(i, i + BATCH);
    const ids = chunk.map((id) => `'${escapeZcqlString(id)}'`).join(",");
    const query = `
      SELECT ROWID, OrgID, ProjectID, TaskID, StoryID, Title, Description, Status, EstimatedHours, AssigneeID, DueDate, IsDeleted, CREATEDTIME, MODIFIEDTIME
      FROM ${TABLE_STORY_SUBTASKS}
      WHERE OrgID='${org}' AND TaskID IN (${ids}) AND (IsDeleted IS NULL OR IsDeleted=0 OR IsDeleted='0')
      ORDER BY CREATEDTIME ASC
    `;
    const rows = await zcql.executeZCQLQuery(query);
    if (Array.isArray(rows)) results.push(...rows);
  }
  return results;
}

async function listByStoryIds(zcql, { orgId, storyIds }) {
  if (!storyIds || storyIds.length === 0) return [];
  const org = escapeZcqlString(orgId);

  const BATCH = 100;
  const results = [];
  for (let i = 0; i < storyIds.length; i += BATCH) {
    const chunk = storyIds.slice(i, i + BATCH);
    const ids = chunk.map((id) => `'${escapeZcqlString(id)}'`).join(",");
    const query = `
      SELECT ROWID, OrgID, ProjectID, TaskID, StoryID, Title, Description, Status, EstimatedHours, AssigneeID, DueDate, IsDeleted, CREATEDTIME, MODIFIEDTIME
      FROM ${TABLE_STORY_SUBTASKS}
      WHERE OrgID='${org}' AND StoryID IN (${ids}) AND (IsDeleted IS NULL OR IsDeleted=0 OR IsDeleted='0')
      ORDER BY CREATEDTIME ASC
    `;
    const rows = await zcql.executeZCQLQuery(query);
    if (Array.isArray(rows)) results.push(...rows);
  }
  return results;
}

async function getById(zcql, { orgId, id }) {
  const org = escapeZcqlString(orgId);
  const safeId = escapeZcqlString(id);
  const query = `
    SELECT ROWID, OrgID, ProjectID, TaskID, StoryID, Title, Description, Status, EstimatedHours, AssigneeID, DueDate, IsDeleted, CREATEDTIME, MODIFIEDTIME
    FROM ${TABLE_STORY_SUBTASKS}
    WHERE OrgID='${org}' AND ROWID='${safeId}' AND (IsDeleted IS NULL OR IsDeleted=0 OR IsDeleted='0')
    LIMIT 1
  `;
  return await zcql.executeZCQLQuery(query);
}

async function insert(datastore, row) {
  return await datastore.table(TABLE_STORY_SUBTASKS).insertRow(row);
}

async function update(datastore, rowid, patch) {
  return await datastore.table(TABLE_STORY_SUBTASKS).updateRow({
    ROWID: rowid,
    ...patch,
  });
}

async function softDelete(datastore, { orgId, id }) {
  return await datastore.table(TABLE_STORY_SUBTASKS).updateRow({
    ROWID: id,
    OrgID: orgId,
    IsDeleted: 1,
  });
}

module.exports = { list, listByTaskIds, listByStoryIds, getById, insert, update, softDelete, unwrap };
