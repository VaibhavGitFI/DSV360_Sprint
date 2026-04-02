"use strict";

const { SPRINT_ADMIN_ROLES } = require("../utils/constants");

module.exports.requireUser = async (req, res, next) => {
  try {
    const userManagement = req.catalystApp.userManagement();
    const user = await userManagement.getCurrentUser();

    // Catalyst sometimes returns null instead of throwing
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    // Attach user to request
    req.user = user;

    // Normalize org/user ids and role
    const orgId =
      user.org_id || user.orgId || user.orgid || user.organization_id || null;
    const roleName = user.role_details?.role_name || "";

    req.userContext = {
      userId: user.user_id || user.userId || user.zuid || user.ZUID || null,
      orgId,
      roleName,
      isSprintAdmin: SPRINT_ADMIN_ROLES.has(roleName),
    };

    // If orgId missing, fail early (prevents 500s)
    if (!orgId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized (org not resolved)",
      });
    }

    return next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
  }
};

// Middleware for write operations — must be used AFTER requireUser
module.exports.requireSprintAdmin = (req, res, next) => {
  if (!req.userContext?.isSprintAdmin) {
    return res.status(403).json({
      success: false,
      message: "Forbidden: insufficient role for this operation",
    });
  }
  return next();
};
