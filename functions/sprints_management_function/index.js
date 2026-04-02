"use strict";

const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const catalyst = require("zcatalyst-sdk-node");

const { requireUser, requireSprintAdmin } = require("./middlewares/requireUser");
const sprintController = require("./controller/sprintController");
const hierarchyController = require("./controller/hierarchyController");
const taskController = require("./controller/taskController");

const app = express();

app.use(cors());
app.use(bodyParser.json());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Attach Catalyst app
app.use((req, res, next) => {
  req.catalystApp = catalyst.initialize(req);
  next();
});

function ensureFn(fn, name) {
  if (typeof fn !== "function") {
    console.error(`[ROUTE_BIND_ERROR] "${name}" is not a function. Got:`, fn);
    throw new Error(`Route handler "${name}" is undefined or not a function`);
  }
  return fn;
}

// ✅ Health
app.get("/health", (req, res) => {
  return res.status(200).json({
    success: true,
    service: "sprints_management_function",
    env: process.env.CATALYST_USER_ENVIRONMENT || "unknown",
  });
});

// ✅ Root
app.get("/", (req, res) => {
  return res.status(200).json({
    success: true,
    service: "sprints_management_function",
    message: "Use /health, /sprints, /hierarchy",
  });
});

// Shorthand: auth = read-only access, admin = write access (Admin/Manager/Team Lead/Super Admin)
const auth = ensureFn(requireUser, "requireUser");
const admin = ensureFn(requireSprintAdmin, "requireSprintAdmin");

// ✅ Sprint routes
app.get("/sprints", auth, ensureFn(sprintController.list, "sprintController.list"));
app.post("/sprints", auth, admin, ensureFn(sprintController.create, "sprintController.create"));
app.get("/sprints/:id", auth, ensureFn(sprintController.getById, "sprintController.getById"));
app.patch("/sprints/:id", auth, admin, ensureFn(sprintController.update, "sprintController.update"));
app.delete("/sprints/:id", auth, admin, ensureFn(sprintController.remove, "sprintController.remove"));
app.post("/sprints/:id/complete", auth, admin, ensureFn(sprintController.complete, "sprintController.complete"));
app.post("/sprints/:id/start", auth, admin, ensureFn(sprintController.start, "sprintController.start"));

// ✅ Hierarchy routes
app.get("/hierarchy", auth, ensureFn(hierarchyController.list, "hierarchyController.list"));

app.post("/milestones", auth, admin, ensureFn(hierarchyController.createMilestone, "hierarchyController.createMilestone"));
app.patch("/milestones/:id", auth, admin, ensureFn(hierarchyController.updateMilestone, "hierarchyController.updateMilestone"));
app.delete("/milestones/:id", auth, admin, ensureFn(hierarchyController.removeMilestone, "hierarchyController.removeMilestone"));

app.post("/epics", auth, admin, ensureFn(hierarchyController.createEpic, "hierarchyController.createEpic"));
app.patch("/epics/:id", auth, admin, ensureFn(hierarchyController.updateEpic, "hierarchyController.updateEpic"));
app.delete("/epics/:id", auth, admin, ensureFn(hierarchyController.removeEpic, "hierarchyController.removeEpic"));

app.post("/stories", auth, admin, ensureFn(hierarchyController.createStory, "hierarchyController.createStory"));
// Field-level auth: any user can update Status, admin required for other fields
app.patch("/stories/:id", auth, (req, res, next) => {
  const fields = Object.keys(req.body || {});
  const statusOnly = fields.length === 1 && fields[0] === "Status";
  if (statusOnly) return next();
  return requireSprintAdmin(req, res, next);
}, ensureFn(hierarchyController.updateStory, "hierarchyController.updateStory"));
app.delete("/stories/:id", auth, admin, ensureFn(hierarchyController.removeStory, "hierarchyController.removeStory"));

// ✅ Task routes
app.get("/tasks", auth, ensureFn(taskController.listByStory, "taskController.listByStory"));
app.post("/tasks", auth, admin, ensureFn(taskController.create, "taskController.create"));
app.patch("/tasks/:id", auth, ensureFn(taskController.update, "taskController.update"));
app.delete("/tasks/:id", auth, admin, ensureFn(taskController.remove, "taskController.remove"));

// ✅ SubTask routes
app.post("/subtasks", auth, admin, ensureFn(taskController.createSubTask, "taskController.createSubTask"));
app.patch("/subtasks/:id", auth, ensureFn(taskController.updateSubTask, "taskController.updateSubTask"));
app.delete("/subtasks/:id", auth, admin, ensureFn(taskController.removeSubTask, "taskController.removeSubTask"));

// ✅ 404
app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: "The endpoint you are looking for does not exist.",
  });
});

// ✅ Error handler
app.use((err, req, res, next) => {
  console.error("[SPRINTS_FUNCTION_ERROR]", err);
  return res.status(500).json({
    success: false,
    message: "Internal Server Error",
    error: err?.message || "Unknown error",
  });
});

module.exports = app;
