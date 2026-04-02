import React, { useEffect, useMemo, useState, useRef, useCallback } from "react";
import { useSelector, useDispatch } from "react-redux";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";

import { useAppState, TaskStatus, Priority, IssueType } from "../../context/AppStateContext";
import { useSprintTheme } from "../../hooks/useSprintTheme";
import { fetchProjects } from "../../redux/Project/ProjectSlice";
import { fetchEmployees } from "../../redux/Employee/EmployeeSlice";

import Toolbar from "./Toolbar";
import Navigator from "./Navigator";
import WorkspaceContent from "./WorkspaceContent";
import IssueDetailDrawer from "./IssueDetailDrawer";
import IssueConstructionModal from "./IssueConstructionModal";
import SprintPlanningModal from "./SprintPlanningModal";

const ADMIN_ROLES = ["Admin", "Super Admin", "Manager", "Team Lead", "Manager/Team Lead"];

const SprintsPage = () => {
  const { theme, isDark, tw } = useSprintTheme();
  const dispatch = useDispatch();

  // Current user & role
  const currUser = useMemo(() => {
    try { return JSON.parse(localStorage.getItem("currUser")) || {}; } catch { return {}; }
  }, []);
  const userId = currUser?.userid;
  const isSprintAdmin = ADMIN_ROLES.includes(currUser?.role);
  const isEmployee = !isSprintAdmin;

  /* ── Data from context (API-backed) ── */
  const {
    milestones, epics, sprints, stories,
    selectedProjectId, setSelectedProjectId,
    loading, error, setError,
    updateStoryStatus, updateStoryAssignment, updateStoryMeta,
    assignStoryToSprint,
    addMilestone, addEpic, addSprint, addStory,
    addTaskToStory, addSubTaskToTask,
    updateTaskStatus, updateSubTaskStatus,
    completeSprint, startSprint,
    storyPagination, loadMoreStories, loadingMore,
  } = useAppState();

  /* ── Projects from Redux ── */
  const { data: projects, isLoading: projectsLoading } = useSelector((s) => s.projectReducer);
  const projectsFetched = useRef(false);

  useEffect(() => {
    if (!projectsFetched.current && !projects?.length && !projectsLoading) {
      projectsFetched.current = true;
      dispatch(fetchProjects());
    }
  }, [dispatch, projects, projectsLoading]);

  /* ── Users from Redux ── */
  const { data: employeesData, isLoading: employeesLoading } = useSelector((s) => s.employeeReducer);
  const employeesFetched = useRef(false);

  useEffect(() => {
    if (!employeesFetched.current && !employeesData?.length && !employeesLoading) {
      employeesFetched.current = true;
      dispatch(fetchEmployees());
    }
  }, [dispatch, employeesData, employeesLoading]);

  const users = useMemo(() => {
    if (!employeesData?.length) return [];
    return employeesData.map((emp) => ({
      id: emp.user_id || "",
      name: `${emp.first_name || ""} ${emp.last_name || ""}`.trim() || "Unknown",
      avatar: emp.profile_pic || `https://ui-avatars.com/api/?name=${encodeURIComponent(emp.first_name || "U")}&background=random`,
    }));
  }, [employeesData]);

  /* ── Story filtering: employees see only their assigned stories ── */
  const visibleStories = useMemo(() => {
    if (isSprintAdmin) return stories;
    if (!userId) return [];
    return stories.filter((s) =>
      s.assigneeId === userId ||
      (s.tasks || []).some((t) =>
        t.assigneeId === userId ||
        (t.subTasks || []).some((st) => st.assigneeId === userId)
      )
    );
  }, [stories, isSprintAdmin, userId]);

  /* ── UI state ── */
  const [activeTab, setActiveTab] = useState("board");
  const [selectedIssueId, setSelectedIssueId] = useState(null);
  const [expandedNodes, setExpandedNodes] = useState(new Set());
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSprintModalOpen, setIsSprintModalOpen] = useState(false);
  const [currentSprintId, setCurrentSprintId] = useState(() => {
    try {
      const saved = localStorage.getItem("dsv_sprintByProject");
      if (saved) {
        const map = JSON.parse(saved);
        const projId = localStorage.getItem("sprintSelectedProjectId") || "";
        return map[projId] || "";
      }
    } catch {}
    return "";
  });

  const [createType, setCreateType] = useState(IssueType.STORY);
  const [createData, setCreateData] = useState({
    title: "", description: "", priority: Priority.MEDIUM, points: 3,
    epicId: "", milestoneId: "", parentId: "", dueDate: "", color: "#243859",
    assigneeId: "", sprintId: "", status: TaskStatus.NOT_STARTED,
    groupName: "", requirementType: "", billingType: "",
    primaryOwnership: "", secondaryOwnership: "",
    fiRemarks: "", clientRemarks: "", zohoProductName: "", moduleName: "",
  });
  const [sprintData, setSprintData] = useState({ name: "", goal: "", startDate: "", endDate: "" });

  // Project dropdown
  const [projectDropdownOpen, setProjectDropdownOpen] = useState(false);
  const [projectSearch, setProjectSearch] = useState("");
  const dropdownRef = useRef(null);

  const handleClickOutside = useCallback((e) => {
    if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
      setProjectDropdownOpen(false);
      setProjectSearch("");
    }
  }, []);

  useEffect(() => {
    if (projectDropdownOpen) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [projectDropdownOpen, handleClickOutside]);

  const filteredProjects = useMemo(() => {
    if (!projects?.length) return [];
    if (!projectSearch.trim()) return projects;
    const q = projectSearch.toLowerCase();
    return projects.filter((p) => (p.Project_Name || "").toLowerCase().includes(q));
  }, [projects, projectSearch]);

  const selectedProjectName = useMemo(() => {
    if (!selectedProjectId || !projects?.length) return "";
    return projects.find((p) => p.ROWID === selectedProjectId)?.Project_Name || "";
  }, [selectedProjectId, projects]);

  // Auto-expand
  const hasAutoExpanded = useRef(false);
  useEffect(() => {
    if (milestones.length > 0 && !hasAutoExpanded.current) {
      hasAutoExpanded.current = true;
      const initial = new Set();
      milestones.forEach((m) => initial.add(m.id));
      epics.forEach((e) => initial.add(e.id));
      setExpandedNodes(initial);
    }
  }, [milestones, epics]); // eslint-disable-line react-hooks/exhaustive-deps

  // Persist sprint selection
  useEffect(() => {
    try {
      if (currentSprintId && selectedProjectId) {
        const saved = localStorage.getItem("dsv_sprintByProject");
        const map = saved ? JSON.parse(saved) : {};
        map[selectedProjectId] = currentSprintId;
        localStorage.setItem("dsv_sprintByProject", JSON.stringify(map));
      }
    } catch {}
  }, [currentSprintId, selectedProjectId]);

  useEffect(() => {
    if (sprints.length === 0) return;
    if (currentSprintId && sprints.some((s) => s.id === currentSprintId)) return;
    const active = sprints.find((s) => s.status === "ACTIVE");
    setCurrentSprintId(active?.id || sprints[0].id);
  }, [sprints, currentSprintId]);

  useEffect(() => {
    setSelectedIssueId(null);
    try {
      const saved = localStorage.getItem("dsv_sprintByProject");
      const map = saved ? JSON.parse(saved) : {};
      setCurrentSprintId(map[selectedProjectId] || "");
    } catch { setCurrentSprintId(""); }
    setExpandedNodes(new Set());
    hasAutoExpanded.current = false;
  }, [selectedProjectId]);

  const activeSprint = useMemo(
    () => sprints.find((s) => s.id === currentSprintId) || sprints[0],
    [sprints, currentSprintId]
  );

  const sprintStories = useMemo(
    () => visibleStories.filter((s) => s.sprintId === activeSprint?.id),
    [visibleStories, activeSprint]
  );

  const backlogStories = useMemo(
    () => visibleStories.filter((s) => !s.sprintId || s.sprintId === ""),
    [visibleStories]
  );

  const selectedStory = useMemo(
    () => visibleStories.find((s) => s.id === selectedIssueId),
    [visibleStories, selectedIssueId]
  );

  const columns = useMemo(
    () => [
      { status: TaskStatus.NOT_STARTED, title: "Not Started", color: tw("bg-slate-50/30", "bg-slate-950/15"), border: tw("border-slate-200/30", "border-slate-900/35") },
      { status: TaskStatus.WIP, title: "WIP", color: tw("bg-blue-50/30", "bg-blue-950/15"), border: tw("border-blue-200/30", "border-blue-900/35") },
      { status: TaskStatus.UNDER_INTERNAL_TESTING, title: "Internal Testing", color: tw("bg-amber-50/30", "bg-amber-950/15"), border: tw("border-amber-200/30", "border-amber-900/35") },
      { status: TaskStatus.PENDING_FROM_ZOHO, title: "Pending Zoho", color: tw("bg-orange-50/30", "bg-orange-950/15"), border: tw("border-orange-200/30", "border-orange-900/35") },
      { status: TaskStatus.PENDING_FROM_CLIENT, title: "Pending Client", color: tw("bg-rose-50/30", "bg-rose-950/15"), border: tw("border-rose-200/30", "border-rose-900/35") },
      { status: TaskStatus.RELEASED_FOR_UAT, title: "Released For UAT", color: tw("bg-purple-50/30", "bg-purple-950/15"), border: tw("border-purple-200/30", "border-purple-900/35") },
      { status: TaskStatus.UAT_APPROVED_BY_CLIENT, title: "UAT Approved", color: tw("bg-teal-50/30", "bg-teal-950/15"), border: tw("border-teal-200/30", "border-teal-900/35") },
      { status: TaskStatus.CLOSED, title: "Closed", color: tw("bg-emerald-50/30", "bg-emerald-950/15"), border: tw("border-emerald-200/30", "border-emerald-900/35") },
    ],
    [isDark] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const toggleNode = useCallback((id) => {
    setExpandedNodes((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  const getPriorityConfig = useCallback((p) => {
    switch (p) {
      case Priority.CRITICAL: return { icon: "\u2191\u2191", color: tw("text-red-600", "text-red-300"), bg: tw("bg-red-50", "bg-red-950/30"), border: tw("border-red-100", "border-red-900/50") };
      case Priority.HIGH: return { icon: "\u2191", color: tw("text-orange-600", "text-orange-300"), bg: tw("bg-orange-50", "bg-orange-950/25"), border: tw("border-orange-100", "border-orange-900/50") };
      case Priority.MEDIUM: return { icon: "=", color: tw("text-blue-600", "text-blue-300"), bg: tw("bg-blue-50", "bg-blue-950/25"), border: tw("border-blue-100", "border-blue-900/50") };
      default: return { icon: "\u2193", color: tw("text-slate-400", "text-slate-400"), bg: tw("bg-slate-50", "bg-slate-900/30"), border: tw("border-slate-100", "border-slate-800/60") };
    }
  }, [isDark]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── Create flow ── */
  const epicsRef = useRef(epics);
  epicsRef.current = epics;
  const milestonesRef = useRef(milestones);
  milestonesRef.current = milestones;
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const currentSprintIdRef = useRef(currentSprintId);
  currentSprintIdRef.current = currentSprintId;

  const handleOpenCreate = useCallback((type, parentId, forcedStatus) => {
    if (!isSprintAdmin) return;
    setCreateType(type);
    setCreateData({
      title: "", description: "", priority: Priority.MEDIUM, points: 3,
      epicId: type === IssueType.STORY ? parentId || epicsRef.current[0]?.id || "" : "",
      milestoneId: type === IssueType.EPIC ? parentId || milestonesRef.current[0]?.id || "" : "",
      parentId: "", dueDate: "", color: "#243859", assigneeId: "",
      sprintId: type === IssueType.STORY && activeTabRef.current === "board" ? currentSprintIdRef.current : "",
      status: forcedStatus || (activeTabRef.current === "board" ? TaskStatus.NOT_STARTED : TaskStatus.BACKLOG),
      groupName: "", requirementType: "", billingType: "",
      primaryOwnership: "", secondaryOwnership: "",
      fiRemarks: "", clientRemarks: "", zohoProductName: "", moduleName: "",
    });
    setIsCreateModalOpen(true);
  }, [isSprintAdmin]);

  const handleOpenCreateStory = useCallback(() => handleOpenCreate(IssueType.STORY), [handleOpenCreate]);
  const closeCreateModal = useCallback(() => setIsCreateModalOpen(false), []);
  const closeSprintModal = useCallback(() => setIsSprintModalOpen(false), []);

  const createTypeRef = useRef(createType);
  createTypeRef.current = createType;
  const createDataRef = useRef(createData);
  createDataRef.current = createData;

  const handleCreateSubmit = useCallback(async (e) => {
    if (e?.preventDefault) e.preventDefault();
    const ct = createTypeRef.current;
    const cd = createDataRef.current;
    if (!cd.title) return;

    if (ct === IssueType.MILESTONE) {
      const newId = await addMilestone({ title: cd.title, description: cd.description, dueDate: cd.dueDate });
      if (newId) setExpandedNodes((prev) => new Set(prev).add(newId));
    } else if (ct === IssueType.EPIC) {
      const newId = await addEpic({
        title: cd.title, description: cd.description, color: cd.color,
        milestoneId: cd.milestoneId || milestonesRef.current[0]?.id || "",
      });
      if (newId) setExpandedNodes((prev) => new Set(prev).add(cd.milestoneId).add(newId));
    } else if (ct === IssueType.STORY) {
      await addStory({
        title: cd.title, description: cd.description, points: cd.points, priority: cd.priority,
        status: cd.status, epicId: cd.epicId || epicsRef.current[0]?.id || "", sprintId: cd.sprintId || "",
        assigneeId: cd.assigneeId || "", groupName: cd.groupName || "", requirementType: cd.requirementType || "",
        billingType: cd.billingType || "", primaryOwnership: cd.primaryOwnership || "",
        secondaryOwnership: cd.secondaryOwnership || "", fiRemarks: cd.fiRemarks || "",
        clientRemarks: cd.clientRemarks || "", zohoProductName: cd.zohoProductName || "", moduleName: cd.moduleName || "",
      });
    }
    setIsCreateModalOpen(false);
  }, [addMilestone, addEpic, addStory]);

  const sprintDataRef = useRef(sprintData);
  sprintDataRef.current = sprintData;

  const handleSprintSubmit = useCallback(async (e) => {
    if (e?.preventDefault) e.preventDefault();
    const sd = sprintDataRef.current;
    if (!sd.name) return;
    const newId = await addSprint({ ...sd });
    if (newId) setCurrentSprintId(newId);
    setIsSprintModalOpen(false);
    setSprintData({ name: "", goal: "", startDate: "", endDate: "" });
  }, [addSprint]);

  /* ── Sprint lifecycle ── */
  const [completeModalOpen, setCompleteModalOpen] = useState(false);
  const [completeLoading, setCompleteLoading] = useState(false);
  const [completeResult, setCompleteResult] = useState(null);

  const handleCompleteSprint = useCallback((sprintId) => {
    setCompleteResult(null);
    setCompleteModalOpen(true);
  }, []);

  const confirmCompleteSprint = useCallback(async (carryOverSprintId) => {
    if (!currentSprintId) return;
    setCompleteLoading(true);
    try {
      const result = await completeSprint(currentSprintId, carryOverSprintId);
      if (result) {
        setCompleteResult(result);
      }
    } finally {
      setCompleteLoading(false);
    }
  }, [currentSprintId, completeSprint]);

  const handleStartSprint = useCallback(async (sprintId) => {
    if (!sprintId) return;
    const ok = await startSprint(sprintId);
    if (ok) {
      setCurrentSprintId(sprintId);
    }
  }, [startSprint]);

  /* ── Export ── */
  const handleExport = useCallback(() => {
    if (!activeSprint && isSprintAdmin) return;
    if (!selectedProjectId) return;

    const getUserName = (id) => users.find((u) => u.id === id)?.name || "";
    const exportStories = isSprintAdmin ? sprintStories : sprintStories;
    const sprintName = activeSprint?.name || "My Work";

    // Sheet 1: Sprint Summary
    const summaryData = [
      { Field: "Sprint Name", Value: sprintName },
      { Field: "Goal", Value: activeSprint?.goal || "" },
      { Field: "Start Date", Value: activeSprint?.startDate || "" },
      { Field: "End Date", Value: activeSprint?.endDate || "" },
      { Field: "Status", Value: activeSprint?.status || "" },
      { Field: "Total Stories", Value: exportStories.length },
      { Field: "Total Story Points", Value: exportStories.reduce((sum, s) => sum + (s.points || 0), 0) },
      { Field: "Total Tasks", Value: exportStories.reduce((sum, s) => sum + (s.tasks || []).length, 0) },
    ];

    // Sheet 2: Stories
    const storiesData = exportStories.map((s) => {
      const epic = epics.find((e) => e.id === s.epicId);
      return {
        "Story ID": s.displayId, Title: s.title, Description: s.description,
        Epic: epic?.title || "", Priority: s.priority, Status: s.status,
        "Story Points": s.points, "Estimated Hours": s.estimatedHours,
        Assignee: getUserName(s.assigneeId),
        "Group Name": s.groupName || "", "Requirement Type": s.requirementType || "",
        "Billing Type": s.billingType || "", "Primary Ownership": getUserName(s.primaryOwnership),
        "Secondary Ownership": getUserName(s.secondaryOwnership),
        "FI Remarks": s.fiRemarks || "", "Client Remarks": s.clientRemarks || "",
        "Zoho Product": s.zohoProductName || "", "Module Name": s.moduleName || "",
        "Tasks Count": (s.tasks || []).length,
      };
    });

    // Sheet 3: Tasks
    const tasksData = [];
    exportStories.forEach((s) => {
      (s.tasks || []).forEach((t) => {
        tasksData.push({
          "Task ID": t.displayId, Title: t.title, "Parent Story": s.title,
          "Story ID": s.displayId, Status: t.status, "Estimated Hours": t.estimatedHours,
          Assignee: getUserName(t.assigneeId), "Due Date": t.dueDate,
          "SubTasks Count": (t.subTasks || []).length,
        });
      });
    });

    const wb = XLSX.utils.book_new();
    const ws1 = XLSX.utils.json_to_sheet(summaryData);
    ws1["!cols"] = [{ wch: 20 }, { wch: 50 }];
    XLSX.utils.book_append_sheet(wb, ws1, "Sprint Summary");

    const ws2 = XLSX.utils.json_to_sheet(storiesData.length ? storiesData : [{ "No stories": "" }]);
    ws2["!cols"] = [{ wch: 12 }, { wch: 30 }, { wch: 40 }, { wch: 20 }, { wch: 12 }, { wch: 14 }, { wch: 14 }, { wch: 16 }, { wch: 20 }, { wch: 16 }, { wch: 18 }, { wch: 14 }, { wch: 20 }, { wch: 20 }, { wch: 30 }, { wch: 30 }, { wch: 18 }, { wch: 16 }, { wch: 12 }];
    XLSX.utils.book_append_sheet(wb, ws2, "Stories");

    const ws3 = XLSX.utils.json_to_sheet(tasksData.length ? tasksData : [{ "No tasks": "" }]);
    ws3["!cols"] = [{ wch: 12 }, { wch: 30 }, { wch: 30 }, { wch: 12 }, { wch: 14 }, { wch: 16 }, { wch: 20 }, { wch: 14 }, { wch: 14 }];
    XLSX.utils.book_append_sheet(wb, ws3, "Tasks");

    // Sheet 4: SubTasks (admin only)
    if (isSprintAdmin) {
      const subTasksData = [];
      exportStories.forEach((s) => {
        (s.tasks || []).forEach((t) => {
          (t.subTasks || []).forEach((st) => {
            subTasksData.push({
              "SubTask ID": st.displayId, Title: st.title, "Parent Task": t.title,
              "Parent Story": s.title, Status: st.status, "Estimated Hours": st.estimatedHours,
              Assignee: getUserName(st.assigneeId), "Due Date": st.dueDate,
            });
          });
        });
      });
      const ws4 = XLSX.utils.json_to_sheet(subTasksData.length ? subTasksData : [{ "No subtasks": "" }]);
      ws4["!cols"] = [{ wch: 14 }, { wch: 30 }, { wch: 30 }, { wch: 30 }, { wch: 14 }, { wch: 16 }, { wch: 20 }, { wch: 14 }];
      XLSX.utils.book_append_sheet(wb, ws4, "SubTasks");
    }

    const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const blob = new Blob([wbout], { type: "application/octet-stream" });
    const safeName = sprintName.replace(/[^a-zA-Z0-9_-]/g, "_");
    saveAs(blob, `${safeName}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  }, [activeSprint, sprintStories, epics, users, isSprintAdmin, selectedProjectId]);

  /* ── Render ── */
  const pageStyle = useMemo(
    () => ({ backgroundColor: theme?.palette?.background?.default, color: theme?.palette?.text?.primary }),
    [theme]
  );
  const shellStyle = useMemo(
    () => ({ backgroundColor: theme?.palette?.background?.paper, borderColor: theme?.palette?.divider }),
    [theme]
  );

  return (
    <div className="flex flex-col h-full overflow-hidden" style={pageStyle}>
      {/* Project Selector */}
      <div style={{
        padding: "10px 24px", borderBottom: `1px solid ${theme?.palette?.divider}`,
        display: "flex", alignItems: "center", gap: 16,
        backgroundColor: theme?.palette?.background?.paper,
      }}>
        <span style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", color: theme?.palette?.text?.secondary }}>
          Project
        </span>
        <div ref={dropdownRef} style={{ position: "relative", minWidth: 240 }}>
          <button
            onClick={() => { setProjectDropdownOpen((v) => !v); setProjectSearch(""); }}
            style={{
              width: "100%", padding: "8px 14px", borderRadius: 12,
              border: `1px solid ${theme?.palette?.divider}`, backgroundColor: theme?.palette?.background?.default,
              color: theme?.palette?.text?.primary, fontSize: 13, fontWeight: 700, cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, outline: "none",
            }}
          >
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {selectedProjectName || "Select a project..."}
            </span>
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, transform: projectDropdownOpen ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 200ms" }}>
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>

          {projectDropdownOpen && (
            <div style={{
              position: "absolute", top: "calc(100% + 6px)", left: 0, right: 0,
              backgroundColor: theme?.palette?.background?.paper, border: `1px solid ${theme?.palette?.divider}`,
              borderRadius: 14, boxShadow: isDark ? "0 16px 48px rgba(0,0,0,0.6)" : "0 16px 48px rgba(0,0,0,0.14)",
              zIndex: 100, maxHeight: 280, display: "flex", flexDirection: "column", overflow: "hidden",
            }}>
              {(projects || []).length > 5 && (
                <div style={{ padding: "8px 10px", borderBottom: `1px solid ${theme?.palette?.divider}` }}>
                  <input autoFocus value={projectSearch} onChange={(e) => setProjectSearch(e.target.value)}
                    placeholder="Search projects..."
                    style={{
                      width: "100%", padding: "6px 10px", borderRadius: 8,
                      border: `1px solid ${theme?.palette?.divider}`, backgroundColor: theme?.palette?.background?.default,
                      color: theme?.palette?.text?.primary, fontSize: 12, fontWeight: 600, outline: "none",
                    }}
                  />
                </div>
              )}
              <div style={{ overflowY: "auto", maxHeight: 230 }}>
                <div
                  onClick={() => { setSelectedProjectId(""); setProjectDropdownOpen(false); setProjectSearch(""); }}
                  style={{
                    padding: "9px 14px", fontSize: 13, fontWeight: 600, color: theme?.palette?.text?.secondary, cursor: "pointer",
                    backgroundColor: !selectedProjectId ? (isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)") : "transparent",
                    borderBottom: `1px solid ${isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)"}`,
                  }}
                  onMouseEnter={(e) => { if (selectedProjectId) e.currentTarget.style.backgroundColor = isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)"; }}
                  onMouseLeave={(e) => { if (selectedProjectId) e.currentTarget.style.backgroundColor = "transparent"; }}
                >
                  Select a project...
                </div>
                {filteredProjects.map((p) => (
                  <div key={p.ROWID}
                    onClick={() => { setSelectedProjectId(p.ROWID); setProjectDropdownOpen(false); setProjectSearch(""); }}
                    style={{
                      padding: "9px 14px", fontSize: 13, fontWeight: 700, color: theme?.palette?.text?.primary, cursor: "pointer",
                      backgroundColor: selectedProjectId === p.ROWID ? (isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)") : "transparent",
                      display: "flex", alignItems: "center", gap: 8,
                    }}
                    onMouseEnter={(e) => { if (selectedProjectId !== p.ROWID) e.currentTarget.style.backgroundColor = isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)"; }}
                    onMouseLeave={(e) => { if (selectedProjectId !== p.ROWID) e.currentTarget.style.backgroundColor = "transparent"; }}
                  >
                    {selectedProjectId === p.ROWID && (
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
                    )}
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.Project_Name}</span>
                  </div>
                ))}
                {filteredProjects.length === 0 && projectSearch && (
                  <div style={{ padding: "12px 14px", fontSize: 12, fontWeight: 600, color: theme?.palette?.text?.secondary, textAlign: "center" }}>
                    No projects match "{projectSearch}"
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
        {(loading || projectsLoading) && <CircularProgress size={18} />}
      </div>

      {/* Error banner */}
      {error && (
        <Alert severity="error" onClose={() => setError(null)} sx={{ borderRadius: 0 }}>{error}</Alert>
      )}

      {/* Empty state — no project selected */}
      {!selectedProjectId && !loading && (
        <div style={{
          flex: 1, display: "flex", alignItems: "center", justifyContent: "center",
          padding: "40px 24px",
        }}>
          <div style={{
            maxWidth: 460, textAlign: "center",
            display: "flex", flexDirection: "column", alignItems: "center", gap: 24,
          }}>
            {/* Illustration — sprint board sketch */}
            <svg width="200" height="150" viewBox="0 0 200 150" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ opacity: isDark ? 0.5 : 0.35 }}>
              {/* Board columns */}
              <rect x="12" y="30" width="50" height="100" rx="8" stroke={isDark ? "#94A3B8" : "#64748B"} strokeWidth="1.5" strokeDasharray="4 3" />
              <rect x="75" y="30" width="50" height="100" rx="8" stroke={isDark ? "#94A3B8" : "#64748B"} strokeWidth="1.5" strokeDasharray="4 3" />
              <rect x="138" y="30" width="50" height="100" rx="8" stroke={isDark ? "#94A3B8" : "#64748B"} strokeWidth="1.5" strokeDasharray="4 3" />
              {/* Column headers */}
              <rect x="20" y="38" width="34" height="4" rx="2" fill={isDark ? "#4E56C0" : "#4E56C0"} opacity="0.6" />
              <rect x="83" y="38" width="28" height="4" rx="2" fill={isDark ? "#9B5DE0" : "#9B5DE0"} opacity="0.6" />
              <rect x="146" y="38" width="32" height="4" rx="2" fill={isDark ? "#9CAB84" : "#9CAB84"} opacity="0.6" />
              {/* Cards in column 1 */}
              <rect x="20" y="52" width="34" height="20" rx="4" fill={isDark ? "#334155" : "#E2E8F0"} />
              <rect x="24" y="57" width="22" height="3" rx="1.5" fill={isDark ? "#64748B" : "#94A3B8"} />
              <rect x="24" y="63" width="14" height="3" rx="1.5" fill={isDark ? "#64748B" : "#94A3B8"} opacity="0.5" />
              <rect x="20" y="78" width="34" height="20" rx="4" fill={isDark ? "#334155" : "#E2E8F0"} />
              <rect x="24" y="83" width="18" height="3" rx="1.5" fill={isDark ? "#64748B" : "#94A3B8"} />
              <rect x="24" y="89" width="26" height="3" rx="1.5" fill={isDark ? "#64748B" : "#94A3B8"} opacity="0.5" />
              {/* Cards in column 2 */}
              <rect x="83" y="52" width="34" height="20" rx="4" fill={isDark ? "#334155" : "#E2E8F0"} />
              <rect x="87" y="57" width="20" height="3" rx="1.5" fill={isDark ? "#64748B" : "#94A3B8"} />
              <rect x="87" y="63" width="12" height="3" rx="1.5" fill={isDark ? "#64748B" : "#94A3B8"} opacity="0.5" />
              {/* Card in column 3 */}
              <rect x="146" y="52" width="34" height="20" rx="4" fill={isDark ? "#334155" : "#E2E8F0"} />
              <rect x="150" y="57" width="24" height="3" rx="1.5" fill={isDark ? "#64748B" : "#94A3B8"} />
              <rect x="150" y="63" width="16" height="3" rx="1.5" fill={isDark ? "#64748B" : "#94A3B8"} opacity="0.5" />
              {/* Decorative dots */}
              <circle cx="45" cy="115" r="2" fill={isDark ? "#60A5FA" : "#2563EB"} opacity="0.4" />
              <circle cx="100" cy="108" r="2" fill={isDark ? "#A78BFA" : "#7C3AED"} opacity="0.4" />
              <circle cx="163" cy="112" r="2" fill={isDark ? "#4ADE80" : "#16A34A"} opacity="0.4" />
            </svg>

            {/* Heading */}
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <h2 style={{
                fontSize: 20, fontWeight: 600, margin: 0, lineHeight: 1.3,
                color: theme?.palette?.text?.primary,
              }}>
                {isEmployee ? "Your sprint workspace" : "Sprint planning starts here"}
              </h2>
              <p style={{
                fontSize: 14, fontWeight: 400, margin: 0, lineHeight: 1.6,
                color: theme?.palette?.text?.secondary, maxWidth: 360,
              }}>
                {isEmployee
                  ? "Pick a project from the dropdown above to see your assigned stories, tasks, and track your progress."
                  : "Choose a project to organize your team's work into sprints, track progress, and keep everyone aligned."
                }
              </p>
            </div>

            {/* Quick tips */}
            <div style={{
              display: "flex", gap: 16, flexWrap: "wrap", justifyContent: "center",
            }}>
              {[
                { label: "Board", desc: "Drag stories across columns" },
                { label: "Backlog", desc: "Prioritize upcoming work" },
                { label: "Timeline", desc: "Visualize your sprint" },
              ].map((tip) => (
                <div key={tip.label} style={{
                  padding: "10px 16px", borderRadius: 12,
                  border: `1px solid ${isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)"}`,
                  backgroundColor: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
                  textAlign: "left", minWidth: 120,
                }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: theme?.palette?.text?.primary, marginBottom: 2 }}>
                    {tip.label}
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 400, color: theme?.palette?.text?.secondary, lineHeight: 1.4 }}>
                    {tip.desc}
                  </div>
                </div>
              ))}
            </div>

            {/* Arrow hint */}
            <div style={{
              display: "flex", alignItems: "center", gap: 6,
              color: theme?.palette?.text?.disabled, fontSize: 12, fontWeight: 500,
              marginTop: 4,
            }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>
              </svg>
              Select a project above to get started
            </div>
          </div>
        </div>
      )}

      {/* Loading state */}
      {selectedProjectId && loading && (
        <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <CircularProgress />
        </div>
      )}

      {/* Sprint content */}
      {selectedProjectId && !loading && (
        <div className="flex flex-col flex-1 overflow-hidden" style={{ ...shellStyle, borderWidth: 0 }}>
          <Toolbar
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            setIsSprintModalOpen={isSprintAdmin ? setIsSprintModalOpen : undefined}
            currentSprintId={currentSprintId}
            setCurrentSprintId={setCurrentSprintId}
            sprints={sprints}
            onCreateIssue={isSprintAdmin ? handleOpenCreateStory : undefined}
            onExport={handleExport}
            isEmployee={isEmployee}
            onCompleteSprint={isSprintAdmin ? handleCompleteSprint : undefined}
            onStartSprint={isSprintAdmin ? handleStartSprint : undefined}
          />

          <div className="flex flex-1 overflow-hidden">
            <Navigator
              milestones={milestones}
              epics={epics}
              stories={visibleStories}
              expandedNodes={expandedNodes}
              toggleNode={toggleNode}
              selectedIssueId={selectedIssueId}
              setSelectedIssueId={setSelectedIssueId}
              handleOpenCreate={isSprintAdmin ? handleOpenCreate : () => {}}
              theme={theme}
              isDark={isDark}
              isEmployee={isEmployee}
            />

            <WorkspaceContent
              activeTab={activeTab}
              columns={columns}
              sprintStories={sprintStories}
              backlogStories={backlogStories}
              epics={epics}
              sprints={sprints}
              users={users}
              selectedIssueId={selectedIssueId}
              setSelectedIssueId={setSelectedIssueId}
              getPriorityConfig={getPriorityConfig}
              assignStoryToSprint={assignStoryToSprint}
              updateStoryStatus={updateStoryStatus}
              handleOpenCreate={isSprintAdmin ? handleOpenCreate : () => {}}
              activeSprint={activeSprint}
              TaskStatus={TaskStatus}
              theme={theme}
              isDark={isDark}
              isEmployee={isEmployee}
              storyPagination={storyPagination}
              loadMoreStories={loadMoreStories}
              loadingMore={loadingMore}
            />

            <IssueDetailDrawer
              selectedIssueId={selectedIssueId}
              selectedStory={selectedStory}
              setSelectedIssueId={setSelectedIssueId}
              users={users}
              sprints={sprints}
              updateStoryStatus={updateStoryStatus}
              updateStoryAssignment={isSprintAdmin ? updateStoryAssignment : undefined}
              assignStoryToSprint={assignStoryToSprint}
              handleOpenCreate={isSprintAdmin ? handleOpenCreate : () => {}}
              TaskStatus={TaskStatus}
              addTaskToStory={isSprintAdmin ? addTaskToStory : undefined}
              addSubTaskToTask={isSprintAdmin ? addSubTaskToTask : undefined}
              updateStoryMeta={isSprintAdmin ? updateStoryMeta : undefined}
              updateTaskStatus={updateTaskStatus}
              updateSubTaskStatus={updateSubTaskStatus}
              projectId={selectedProjectId}
              projectName={selectedProjectName}
              isEmployee={isEmployee}
            />
          </div>

          {isSprintAdmin && (
            <IssueConstructionModal
              open={isCreateModalOpen}
              onClose={closeCreateModal}
              createType={createType}
              createData={createData}
              setCreateData={setCreateData}
              handleCreateSubmit={handleCreateSubmit}
              epics={epics}
              sprints={sprints}
              milestones={milestones}
              users={users}
              Priority={Priority}
              TaskStatus={TaskStatus}
              theme={theme}
              isDark={isDark}
            />
          )}

          {isSprintAdmin && (
            <SprintPlanningModal
              open={isSprintModalOpen}
              onClose={closeSprintModal}
              sprintData={sprintData}
              setSprintData={setSprintData}
              onSubmit={handleSprintSubmit}
              theme={theme}
              isDark={isDark}
            />
          )}

          {/* Sprint Completion Modal */}
          {completeModalOpen && (
            <div style={{
              position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
              backgroundColor: isDark ? "rgba(0,0,0,0.6)" : "rgba(0,0,0,0.4)",
              backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)",
              zIndex: 1300, display: "flex", alignItems: "center", justifyContent: "center", padding: 20,
            }} onClick={() => !completeLoading && setCompleteModalOpen(false)}>
              <div onClick={(e) => e.stopPropagation()} style={{
                width: "100%", maxWidth: 480, backgroundColor: theme?.palette?.background?.paper,
                borderRadius: 20, border: `1px solid ${theme?.palette?.divider}`,
                boxShadow: isDark ? "0 24px 80px rgba(0,0,0,0.6)" : "0 24px 80px rgba(0,0,0,0.15)",
                padding: 24, display: "flex", flexDirection: "column", gap: 16,
              }}>
                {!completeResult ? (
                  <>
                    <h3 style={{ fontSize: 18, fontWeight: 900, color: theme?.palette?.text?.primary, margin: 0 }}>
                      Complete Sprint
                    </h3>
                    <p style={{ fontSize: 13, color: theme?.palette?.text?.secondary, margin: 0 }}>
                      Completing <strong>{activeSprint?.name}</strong> will mark it as done. Incomplete stories will be moved to the selected destination.
                    </p>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      <label style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em", color: theme?.palette?.text?.secondary }}>
                        Move incomplete stories to:
                      </label>
                      <select
                        id="carryOverSelect"
                        defaultValue=""
                        style={{
                          padding: "10px 14px", borderRadius: 12, border: `1px solid ${theme?.palette?.divider}`,
                          backgroundColor: theme?.palette?.background?.default, color: theme?.palette?.text?.primary,
                          fontSize: 13, fontWeight: 700, outline: "none",
                        }}
                      >
                        <option value="">Backlog (no sprint)</option>
                        {sprints.filter((s) => s.id !== currentSprintId && s.status !== "COMPLETED").map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                    </div>
                    <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 8 }}>
                      <button
                        onClick={() => setCompleteModalOpen(false)}
                        disabled={completeLoading}
                        style={{
                          padding: "10px 20px", borderRadius: 12, border: `1px solid ${theme?.palette?.divider}`,
                          backgroundColor: theme?.palette?.background?.default, color: theme?.palette?.text?.primary,
                          fontSize: 13, fontWeight: 800, cursor: "pointer",
                        }}
                      >Cancel</button>
                      <button
                        onClick={() => {
                          const sel = document.getElementById("carryOverSelect");
                          confirmCompleteSprint(sel?.value || "");
                        }}
                        disabled={completeLoading}
                        style={{
                          padding: "10px 20px", borderRadius: 12, border: "none",
                          backgroundColor: isDark ? "#4ADE80" : "#16A34A", color: "#FFFFFF",
                          fontSize: 13, fontWeight: 800, cursor: completeLoading ? "wait" : "pointer",
                          opacity: completeLoading ? 0.7 : 1,
                        }}
                      >{completeLoading ? "Completing..." : "Complete Sprint"}</button>
                    </div>
                  </>
                ) : (
                  <>
                    <h3 style={{ fontSize: 18, fontWeight: 900, color: isDark ? "#4ADE80" : "#16A34A", margin: 0 }}>
                      Sprint Completed
                    </h3>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 700, color: theme?.palette?.text?.primary }}>
                        <span>Completed stories</span><span>{completeResult.completedStories}</span>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 700, color: theme?.palette?.text?.primary }}>
                        <span>Incomplete (carried over)</span><span>{completeResult.incompleteStories}</span>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 700, color: theme?.palette?.text?.primary }}>
                        <span>Points completed</span><span>{completeResult.completedPoints}/{completeResult.totalPoints}</span>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 700, color: theme?.palette?.text?.secondary }}>
                        <span>Carried over to</span><span>{completeResult.carriedOverTo === "BACKLOG" ? "Backlog" : sprints.find((s) => s.id === completeResult.carriedOverTo)?.name || "Backlog"}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => { setCompleteModalOpen(false); setCompleteResult(null); }}
                      style={{
                        padding: "10px 20px", borderRadius: 12, border: "none",
                        backgroundColor: isDark ? "#60A5FA" : "#2563EB", color: "#FFFFFF",
                        fontSize: 13, fontWeight: 800, cursor: "pointer", alignSelf: "flex-end", marginTop: 8,
                      }}
                    >Done</button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SprintsPage;
