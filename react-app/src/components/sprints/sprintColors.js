/**
 * Centralized status and priority color definitions for the sprint module.
 * Import these instead of duplicating color maps in individual components.
 */

export const STATUS_COLORS = {
  NOT_STARTED: "#4E56C0",
  TODO: "#4E56C0",
  WIP: "#9B5DE0",
  IN_PROGRESS: "#9B5DE0",
  UNDER_INTERNAL_TESTING: "#D78FEE",
  CODE_REVIEW: "#D78FEE",
  RELEASED_FOR_UAT: "#FDCFFA",
  QA: "#FDCFFA",
  PENDING_FROM_ZOHO: "#FD7979",
  PENDING_FROM_CLIENT: "#FD7979",
  BLOCKED: "#FD7979",
  UAT_APPROVED_BY_CLIENT: "#9CAB84",
  CLOSED: "#9CAB84",
  DONE: "#9CAB84",
  BACKLOG: "#64748B",
};

export const PRIORITY_COLORS = {
  CRITICAL: { bg: "#DC2626", text: "#FFFFFF" },
  HIGH: { bg: "#EA580C", text: "#FFFFFF" },
  MEDIUM: { bg: "#2563EB", text: "#FFFFFF" },
  LOW: { bg: "#64748B", text: "#FFFFFF" },
};

export const DONE_STATUSES = ["DONE", "CLOSED", "UAT_APPROVED_BY_CLIENT"];

export const COLUMN_CONFIG = [
  { status: "NOT_STARTED", title: "Not Started", hue: "slate" },
  { status: "WIP", title: "WIP", hue: "violet" },
  { status: "UNDER_INTERNAL_TESTING", title: "Internal Testing", hue: "purple" },
  { status: "PENDING_FROM_ZOHO", title: "Pending (Zoho)", hue: "red" },
  { status: "PENDING_FROM_CLIENT", title: "Pending (Client)", hue: "orange" },
  { status: "RELEASED_FOR_UAT", title: "Released for UAT", hue: "pink" },
  { status: "UAT_APPROVED_BY_CLIENT", title: "UAT Approved", hue: "emerald" },
  { status: "CLOSED", title: "Closed", hue: "green" },
];

/**
 * Returns foreground color (black or white) for best contrast against a given hex background.
 */
export const textForBg = (hex) => {
  const c = (hex || "#000000").replace("#", "");
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 >= 160 ? "#000000" : "#FFFFFF";
};

export const getStatusColor = (status) => STATUS_COLORS[status] || "#64748B";
export const getPriorityColor = (priority) => PRIORITY_COLORS[priority] || PRIORITY_COLORS.MEDIUM;
