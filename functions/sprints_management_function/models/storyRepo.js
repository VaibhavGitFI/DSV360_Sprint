"use strict";

const { TABLE_STORIES } = require("../utils/constants");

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

async function list(zcql, { orgId, projectId, limit, offset }) {
  const org = escapeZcqlString(orgId);
  const proj = escapeZcqlString(projectId);

  const where = [`OrgID='${org}'`, `(IsDeleted IS NULL OR IsDeleted=0 OR IsDeleted='0')`];
  if (proj) where.push(`ProjectID='${proj}'`);

  let query = `
    SELECT ROWID, OrgID, ProjectID, EpicID, SprintID, Title, Description, Points, Priorityy, Status, AssigneeID, GroupName, RequirementType, BillingType, PrimaryOwnership, SecondaryOwnership, FIRemarks, ClientRemarks, ZohoProductName, ModuleName, IsDeleted, CREATEDTIME, MODIFIEDTIME
    FROM ${TABLE_STORIES}
    WHERE ${where.join(" AND ")}
    ORDER BY CREATEDTIME ASC
  `;

  if (limit > 0) {
    query += ` LIMIT ${parseInt(limit, 10)}`;
    if (offset > 0) query += ` OFFSET ${parseInt(offset, 10)}`;
  }

  return await zcql.executeZCQLQuery(query);
}

async function count(zcql, { orgId, projectId }) {
  const org = escapeZcqlString(orgId);
  const proj = escapeZcqlString(projectId);

  const where = [`OrgID='${org}'`, `(IsDeleted IS NULL OR IsDeleted=0 OR IsDeleted='0')`];
  if (proj) where.push(`ProjectID='${proj}'`);

  const query = `
    SELECT COUNT(ROWID) AS total
    FROM ${TABLE_STORIES}
    WHERE ${where.join(" AND ")}
  `;

  const rows = await zcql.executeZCQLQuery(query);
  if (Array.isArray(rows) && rows.length > 0) {
    const first = rows[0];
    // ZCQL COUNT wraps results in different shapes depending on context:
    // { Stories: { total: N } } or { total: N } or { Stories: { ROWID: N } } or nested deeper
    const keys = Object.keys(first || {});
    for (const key of keys) {
      const inner = first[key];
      if (typeof inner === "object" && inner !== null) {
        // Try inner.total, inner.ROWID (COUNT alias), or first numeric value
        if (inner.total !== undefined) return Number(inner.total);
        const innerVals = Object.values(inner);
        for (const v of innerVals) {
          if (typeof v === "number" || (typeof v === "string" && !isNaN(v))) return Number(v);
        }
      }
      if (typeof inner === "number") return inner;
      if (typeof inner === "string" && !isNaN(inner)) return Number(inner);
    }
    // Last resort: try first.total directly
    if (first.total !== undefined) return Number(first.total);
  }
  return 0;
}

async function getById(zcql, { orgId, id }) {
  const org = escapeZcqlString(orgId);
  const safeId = escapeZcqlString(id);
  const query = `
    SELECT ROWID, OrgID, ProjectID, EpicID, SprintID, Title, Description, Points, Priorityy, Status, AssigneeID, GroupName, RequirementType, BillingType, PrimaryOwnership, SecondaryOwnership, FIRemarks, ClientRemarks, ZohoProductName, ModuleName, IsDeleted, CREATEDTIME, MODIFIEDTIME
    FROM ${TABLE_STORIES}
    WHERE OrgID='${org}' AND ROWID='${safeId}' AND (IsDeleted IS NULL OR IsDeleted=0 OR IsDeleted='0')
    LIMIT 1
  `;
  return await zcql.executeZCQLQuery(query);
}

async function insert(datastore, row) {
  return await datastore.table(TABLE_STORIES).insertRow(row);
}

// ✅ NEW: update story row
async function update(datastore, rowid, patch) {
  const table = datastore.table(TABLE_STORIES);
  return await table.updateRow({
    ROWID: rowid,
    ...patch,
  });
}

async function softDelete(datastore, { orgId, id }) {
  return await datastore.table(TABLE_STORIES).updateRow({
    ROWID: id,
    OrgID: orgId,
    IsDeleted: 1,
  });
}

module.exports = { list, count, getById, insert, update, softDelete, unwrap };
