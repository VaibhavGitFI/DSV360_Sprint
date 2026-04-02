import React, { useState, useEffect, useCallback, useMemo } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import { HIDDEN_STATUSES } from "../../context/AppStateContext";

const formatTime = (decimalHours) => {
  const h = Math.floor(decimalHours || 0);
  const m = Math.round(((decimalHours || 0) - h) * 60);
  if (m === 0) return `${h}h`;
  if (h === 0) return `${m}m`;
  return `${h}h ${m}m`;
};

const formatMinutesToDisplay = (mins) => {
  const totalMins = Number(mins) || 0;
  const h = Math.floor(totalMins / 60);
  const m = Math.round(totalMins % 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
};

const TaskDetailModal = ({
  open,
  onClose,
  task,
  story,
  users,
  TaskStatus,
  updateTaskStatus,
  updateSubTaskStatus,
  addSubTaskToTask,
  projectId,
  projectName,
  isEmployee,
  // timer
  timerRunning,
  timerLoading,
  timerElapsed,
  handleStartTimer,
  onStopTimerOpen,
  // log time
  openLogTime,
  logTimeTarget,
  logTimeForm,
  setLogTimeForm,
  logTimeLoading,
  logTimeMsg,
  handleLogTimeSubmit,
  closeLogTime,
  // subtask creation
  openSubTaskCreate,
}) => {
  const [activeSubTab, setActiveSubTab] = useState("details");
  const [timeEntries, setTimeEntries] = useState([]);
  const [timeEntriesLoading, setTimeEntriesLoading] = useState(false);

  const currUser = useMemo(() => {
    try { return JSON.parse(localStorage.getItem("currUser")) || {}; } catch { return {}; }
  }, []);

  const mode = useMemo(() => {
    // Check localStorage (set by Layout1 theme toggle)
    if (localStorage.getItem("darkMode") === "true") return "dark";
    // Fallback: check data-theme attribute
    const stored = document.documentElement.getAttribute("data-theme");
    if (stored === "dark") return "dark";
    // Fallback: system preference
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    return mq?.matches ? "dark" : "light";
  }, []);

  const C = useMemo(() => {
    const light = {
      bg: "#FFFFFF", surface: "#F8FAFC", surface2: "#F1F5F9",
      border: "rgba(0,0,0,0.10)", borderSoft: "rgba(0,0,0,0.06)",
      text: "#0F172A", textSoft: "#64748B", textMuted: "#94A3B8",
      accent: "#2563EB", accentSoft: "rgba(37,99,235,0.08)",
      success: "#16A34A", successSoft: "rgba(22,163,74,0.08)",
      danger: "#DC2626", dangerSoft: "rgba(220,38,38,0.06)",
      orange: "#EA580C", orangeSoft: "rgba(234,88,12,0.08)",
      purple: "#7C3AED",
      overlay: "rgba(0,0,0,0.4)",
    };
    const dark = {
      bg: "#1E1E2E", surface: "#262637", surface2: "#2A2A3C",
      border: "rgba(255,255,255,0.12)", borderSoft: "rgba(255,255,255,0.08)",
      text: "#E2E8F0", textSoft: "#94A3B8", textMuted: "#64748B",
      accent: "#60A5FA", accentSoft: "rgba(96,165,250,0.12)",
      success: "#4ADE80", successSoft: "rgba(74,222,128,0.12)",
      danger: "#F87171", dangerSoft: "rgba(248,113,113,0.10)",
      orange: "#FB923C", orangeSoft: "rgba(251,146,60,0.12)",
      purple: "#A78BFA",
      overlay: "rgba(0,0,0,0.6)",
    };
    return mode === "dark" ? dark : light;
  }, [mode]);

  const statusColor = useCallback((st) => {
    const map = {
      NOT_STARTED: "#4E56C0", TODO: "#4E56C0",
      WIP: "#9B5DE0", IN_PROGRESS: "#9B5DE0",
      UNDER_INTERNAL_TESTING: "#D78FEE", CODE_REVIEW: "#D78FEE",
      RELEASED_FOR_UAT: "#FDCFFA", QA: "#FDCFFA",
      PENDING_FROM_ZOHO: "#FD7979", PENDING_FROM_CLIENT: "#FD7979", BLOCKED: "#FD7979",
      UAT_APPROVED_BY_CLIENT: "#9CAB84", CLOSED: "#9CAB84", DONE: "#9CAB84",
    };
    return map[st] || C.accent;
  }, [C.accent]);

  const textForBg = (hex) => {
    const c = (hex || "#000000").replace("#", "");
    const r = parseInt(c.slice(0, 2), 16);
    const g = parseInt(c.slice(2, 4), 16);
    const b = parseInt(c.slice(4, 6), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 >= 160 ? "#000000" : "#FFFFFF";
  };

  // Fetch time entries when "Time Entries" tab is active
  useEffect(() => {
    if (!open || activeSubTab !== "timeEntries" || !task?.id) return;
    setTimeEntriesLoading(true);
    const today = new Date();
    const thirtyDaysAgo = new Date(today);
    thirtyDaysAgo.setDate(today.getDate() - 90);
    const startDate = thirtyDaysAgo.toISOString().split("T")[0];
    const endDate = today.toISOString().split("T")[0];

    axios.get(`/server/time_entry_management_application_function/timeentry/${task.id}`, {
      params: { startDate, endDate, source: "sprint" },
    }).then((res) => {
      setTimeEntries(res.data?.data || []);
    }).catch((err) => {
      console.warn("[TaskDetailModal] Failed to fetch time entries:", err?.message || err);
      setTimeEntries([]);
    }).finally(() => {
      setTimeEntriesLoading(false);
    });
  }, [open, activeSubTab, task?.id]);

  // Reset tab when modal opens
  useEffect(() => {
    if (open) setActiveSubTab("details");
  }, [open, task?.id]);

  // Animation state for smooth open/close
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => requestAnimationFrame(() => setVisible(true)));
    } else {
      setVisible(false);
    }
  }, [open]);

  if (!open || !task) return null;

  const assignee = users.find((u) => u.id === task.assigneeId);
  const bg = statusColor(task.status);
  const fg = textForBg(bg);

  const subTasks = task.subTasks || [];
  const doneSubtasks = subTasks.filter((st) => ["DONE", "CLOSED", "UAT_APPROVED_BY_CLIENT"].includes(st.status)).length;
  const subtaskPct = subTasks.length > 0 ? Math.round((doneSubtasks / subTasks.length) * 100) : 0;

  const totalLoggedMins = timeEntries.reduce((sum, group) => sum + (group.totalTime || 0), 0);

  return (
    <>
    <style>{`
      @keyframes fadeSlideIn {
        from { opacity: 0; transform: translateY(6px); }
        to { opacity: 1; transform: translateY(0); }
      }
      @keyframes spin {
        to { transform: rotate(360deg); }
      }
    `}</style>
    <div
      style={{
        position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: C.overlay, zIndex: 1300,
        backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)",
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: 20,
        opacity: visible ? 1 : 0,
        transition: "opacity 200ms ease",
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%", maxWidth: 820, maxHeight: "90vh",
          backgroundColor: C.bg, borderRadius: 20,
          border: `1px solid ${C.border}`,
          boxShadow: mode === "dark"
            ? "0 24px 80px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.05)"
            : "0 24px 80px rgba(0,0,0,0.15)",
          display: "flex", flexDirection: "column",
          overflow: "hidden",
          transform: visible ? "scale(1) translateY(0)" : "scale(0.96) translateY(12px)",
          opacity: visible ? 1 : 0,
          transition: "transform 250ms cubic-bezier(0.4,0,0.2,1), opacity 250ms ease",
        }}
      >
        {/* ── Header ── */}
        <div style={{
          padding: "18px 24px",
          borderBottom: `1px solid ${C.border}`,
          backgroundColor: C.surface,
          display: "flex", alignItems: "center", justifyContent: "space-between",
          gap: 12, flexShrink: 0,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <span style={{
              fontSize: 11, fontWeight: 900, letterSpacing: "0.16em", textTransform: "uppercase",
              color: "#FFFFFF", padding: "6px 12px", borderRadius: 10, backgroundColor: "#4E56C0",
            }}>{task.displayId}</span>

            <span style={{
              padding: "5px 12px", borderRadius: 10, backgroundColor: bg, color: fg,
              fontSize: 10, fontWeight: 900, letterSpacing: "0.12em", textTransform: "uppercase",
            }}>{String(task.status || "").replaceAll("_", " ")}</span>

            {story && (
              <span style={{
                fontSize: 11, fontWeight: 700, color: C.textSoft,
                overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
              }}>
                {story.displayId} &middot; {story.title}
              </span>
            )}
          </div>

          <button
            onClick={onClose}
            style={{
              width: 36, height: 36, borderRadius: 12,
              display: "grid", placeItems: "center",
              border: `1px solid ${C.borderSoft}`,
              backgroundColor: C.surface, color: C.text,
              cursor: "pointer", flexShrink: 0,
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* ── Task Title + Meta ── */}
        <div style={{ padding: "18px 24px 0", flexShrink: 0 }}>
          <h2 style={{ fontSize: 22, fontWeight: 900, color: C.text, margin: 0, lineHeight: 1.2 }}>
            {task.title}
          </h2>
          <div style={{ display: "flex", gap: 20, marginTop: 14, flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {assignee?.avatar ? (
                <img src={assignee.avatar} alt="" style={{ width: 28, height: 28, borderRadius: 10, objectFit: "cover", border: `1px solid ${C.borderSoft}` }} />
              ) : (
                <div style={{ width: 28, height: 28, borderRadius: 10, border: `1px solid ${C.borderSoft}`, backgroundColor: C.surface2, display: "grid", placeItems: "center", fontSize: 14 }}>&#128100;</div>
              )}
              <span style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{assignee?.name || "Unassigned"}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={C.textSoft} strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              <span style={{ fontSize: 13, fontWeight: 700, color: C.textSoft }}>{formatTime(Number(task.estimatedHours || 0))}</span>
            </div>
            {task.dueDate && (
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={C.textSoft} strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                <span style={{ fontSize: 13, fontWeight: 700, color: C.textSoft }}>{task.dueDate}</span>
              </div>
            )}

            {/* Status change */}
            {updateTaskStatus && (
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 11, fontWeight: 800, color: C.textMuted, textTransform: "uppercase", letterSpacing: "0.08em" }}>Status:</span>
                <select
                  value={task.status || ""}
                  onChange={(e) => updateTaskStatus(story?.id, task.id, e.target.value)}
                  style={{
                    padding: "4px 8px", borderRadius: 8, backgroundColor: bg, color: fg,
                    fontSize: 11, fontWeight: 900, border: `1px solid ${C.borderSoft}`,
                    cursor: "pointer", outline: "none", textTransform: "uppercase",
                    letterSpacing: "0.08em",
                    colorScheme: mode === "dark" ? "dark" : "light",
                  }}
                >
                  {Object.values(TaskStatus || {}).filter((s) => !HIDDEN_STATUSES.includes(s)).map((s) => (
                    <option key={s} value={s}>{s.replaceAll("_", " ")}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Timer + Log time actions */}
          <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
            <button
              onClick={() => openLogTime(task.id, null)}
              style={{
                padding: "8px 14px", borderRadius: 10,
                border: `1px solid ${C.borderSoft}`,
                backgroundColor: C.successSoft, color: C.success,
                fontSize: 11, fontWeight: 900, letterSpacing: "0.08em",
                textTransform: "uppercase", cursor: "pointer",
              }}
            >+ Log Time</button>

            {timerRunning?.taskId === task.id && !timerRunning?.subTaskId ? (
              <>
                <button
                  onClick={() => onStopTimerOpen()}
                  disabled={timerLoading}
                  style={{
                    padding: "8px 14px", borderRadius: 10,
                    border: `1px solid ${C.borderSoft}`,
                    backgroundColor: C.dangerSoft, color: C.danger,
                    fontSize: 11, fontWeight: 900, letterSpacing: "0.08em",
                    textTransform: "uppercase", cursor: "pointer",
                  }}
                >Stop Timer</button>
                {timerElapsed && (
                  <span style={{
                    padding: "8px 14px", borderRadius: 10,
                    backgroundColor: C.dangerSoft, color: C.danger,
                    fontSize: 13, fontWeight: 900, fontFamily: "monospace",
                  }}>{timerElapsed}</span>
                )}
              </>
            ) : (
              <button
                onClick={() => handleStartTimer(task.id, null)}
                disabled={timerLoading || !!timerRunning}
                style={{
                  padding: "8px 14px", borderRadius: 10,
                  border: `1px solid ${C.borderSoft}`,
                  backgroundColor: C.accentSoft, color: C.accent,
                  fontSize: 11, fontWeight: 900, letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  cursor: timerRunning ? "not-allowed" : "pointer",
                  opacity: timerRunning ? 0.5 : 1,
                }}
              >Start Timer</button>
            )}
          </div>

          {/* Inline log time form for task */}
          {logTimeTarget?.taskId === task.id && !logTimeTarget?.subTaskId && (
            <div style={{
              marginTop: 12, padding: 14, borderRadius: 14,
              border: `1px solid ${C.borderSoft}`, backgroundColor: C.surface2,
              display: "flex", flexDirection: "column", gap: 10,
            }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
                <input type="date" value={logTimeForm.date} max={new Date().toISOString().split("T")[0]} onChange={e => setLogTimeForm(f => ({ ...f, date: e.target.value }))}
                  style={{ padding: "8px 10px", borderRadius: 8, border: `1px solid ${logTimeForm.date > new Date().toISOString().split("T")[0] ? C.danger : C.border}`, backgroundColor: C.bg, color: C.text, fontSize: 12, colorScheme: mode }} />
                <input type="time" value={logTimeForm.startTime} onChange={e => setLogTimeForm(f => ({ ...f, startTime: e.target.value }))}
                  style={{ padding: "8px 10px", borderRadius: 8, border: `1px solid ${C.border}`, backgroundColor: C.bg, color: C.text, fontSize: 12, colorScheme: mode }} />
                <input type="time" value={logTimeForm.endTime} onChange={e => setLogTimeForm(f => ({ ...f, endTime: e.target.value }))}
                  style={{ padding: "8px 10px", borderRadius: 8, border: `1px solid ${C.border}`, backgroundColor: C.bg, color: C.text, fontSize: 12, colorScheme: mode }} />
              </div>
              {logTimeForm.date > new Date().toISOString().split("T")[0] && (
                <span style={{ fontSize: 11, fontWeight: 700, color: C.danger }}>Cannot log time for a future date</span>
              )}
              <textarea placeholder="Note (required)" value={logTimeForm.note} maxLength={2000}
                onChange={e => setLogTimeForm(f => ({ ...f, note: e.target.value }))}
                rows={3}
                style={{ padding: "8px 10px", borderRadius: 8, border: `1px solid ${C.border}`, backgroundColor: C.bg, color: C.text, fontSize: 12, resize: "vertical", minHeight: 60, fontFamily: "inherit" }} />
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <select value={logTimeForm.type} onChange={e => setLogTimeForm(f => ({ ...f, type: e.target.value }))}
                  style={{ padding: "8px 10px", borderRadius: 8, border: `1px solid ${C.border}`, backgroundColor: C.bg, color: C.text, fontSize: 12, colorScheme: mode }}>
                  <option value="Non-Billable">Non-Billable</option>
                  <option value="Billable">Billable</option>
                </select>
                <span style={{ fontSize: 11, color: C.textMuted }}>{logTimeForm.note.length}/2000</span>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <button onClick={handleLogTimeSubmit} disabled={logTimeLoading || logTimeForm.date > new Date().toISOString().split("T")[0]}
                  style={{ padding: "7px 14px", borderRadius: 10, border: "none", backgroundColor: C.success, color: "#fff", fontSize: 11, fontWeight: 900, cursor: logTimeForm.date > new Date().toISOString().split("T")[0] ? "not-allowed" : "pointer", opacity: logTimeForm.date > new Date().toISOString().split("T")[0] ? 0.5 : 1 }}>
                  {logTimeLoading ? "Saving..." : "Save"}
                </button>
                <button onClick={closeLogTime}
                  style={{ padding: "7px 14px", borderRadius: 10, border: `1px solid ${C.borderSoft}`, backgroundColor: C.bg, color: C.text, fontSize: 11, fontWeight: 900, cursor: "pointer" }}>
                  Cancel
                </button>
                {logTimeMsg && <span style={{ fontSize: 11, fontWeight: 700, color: logTimeMsg.includes("added") ? C.success : C.danger }}>{logTimeMsg}</span>}
              </div>
            </div>
          )}
        </div>

        {/* ── Tabs ── */}
        <div style={{
          display: "flex", gap: 0, padding: "0 24px", marginTop: 16,
          borderBottom: `1px solid ${C.border}`, flexShrink: 0,
        }}>
          {[
            { key: "details", label: `Sub-tasks (${subTasks.length})` },
            { key: "timeEntries", label: "Time Entries" },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveSubTab(tab.key)}
              style={{
                padding: "10px 18px",
                fontSize: 12, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase",
                color: activeSubTab === tab.key ? C.accent : C.textSoft,
                borderBottom: activeSubTab === tab.key ? `2px solid ${C.accent}` : "2px solid transparent",
                background: "none", border: "none", cursor: "pointer",
                borderBottomStyle: "solid",
                marginBottom: -1,
                transition: "color 200ms ease, border-color 200ms ease",
              }}
            >{tab.label}</button>
          ))}
        </div>

        {/* ── Tab Content ── */}
        <div style={{ flex: 1, overflowY: "auto", padding: "18px 24px 24px" }}>

          {/* ── Sub-tasks Tab ── */}
          {activeSubTab === "details" && (
            <div style={{ animation: "fadeSlideIn 200ms ease" }}>
              {/* Subtask progress */}
              {subTasks.length > 0 && (
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
                  <div style={{ flex: 1, height: 6, borderRadius: 6, backgroundColor: C.surface2 }}>
                    <div style={{
                      height: "100%", borderRadius: 6,
                      backgroundColor: doneSubtasks === subTasks.length ? C.success : C.accent,
                      width: `${subtaskPct}%`, transition: "width 300ms",
                    }} />
                  </div>
                  <span style={{ fontSize: 12, fontWeight: 800, color: C.textSoft, whiteSpace: "nowrap" }}>
                    {doneSubtasks}/{subTasks.length} done
                  </span>
                </div>
              )}

              {/* Add subtask button */}
              {!isEmployee && (
                <div style={{ marginBottom: 14 }}>
                  <button
                    onClick={() => openSubTaskCreate(task)}
                    style={{
                      padding: "8px 14px", borderRadius: 10,
                      border: `1px solid ${C.borderSoft}`,
                      backgroundColor: C.surface2, color: C.text,
                      fontSize: 11, fontWeight: 900, letterSpacing: "0.10em",
                      textTransform: "uppercase", cursor: "pointer",
                    }}
                  >+ Add Sub-task</button>
                </div>
              )}

              {/* Subtask list */}
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {subTasks.map((st) => {
                  const stBg = statusColor(st.status);
                  const stFg = textForBg(stBg);
                  const stAssignee = users.find((u) => u.id === st.assigneeId);
                  const isTimerOnSubtask = timerRunning?.taskId === task.id && timerRunning?.subTaskId === st.id;

                  return (
                    <div
                      key={st.id}
                      style={{
                        borderRadius: 16, overflow: "hidden",
                        border: `1.5px solid ${mode === "dark" ? "rgba(251,146,60,0.30)" : "rgba(234,88,12,0.18)"}`,
                        borderLeft: `4px solid ${C.orange}`,
                        backgroundColor: C.orangeSoft,
                      }}
                    >
                      {/* Subtask header */}
                      <div style={{
                        padding: "12px 16px",
                        display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10,
                      }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                          <span style={{
                            fontSize: 10, fontWeight: 900, color: "#FFFFFF",
                            backgroundColor: C.purple, padding: "3px 8px", borderRadius: 8,
                            whiteSpace: "nowrap", flexShrink: 0,
                          }}>{st.displayId}</span>
                          <span style={{
                            fontSize: 13, fontWeight: 800, color: C.text,
                            overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                          }}>{st.title}</span>
                        </div>

                        {updateSubTaskStatus ? (
                          <select
                            value={st.status || ""}
                            onChange={(e) => updateSubTaskStatus(story?.id, task.id, st.id, e.target.value)}
                            style={{
                              padding: "4px 8px", borderRadius: 8, backgroundColor: stBg, color: stFg,
                              fontSize: 10, fontWeight: 900, letterSpacing: "0.10em", textTransform: "uppercase",
                              border: `1px solid ${C.borderSoft}`, cursor: "pointer", outline: "none",
                              colorScheme: mode,
                            }}
                          >
                            {Object.values(TaskStatus || {}).filter((s) => !HIDDEN_STATUSES.includes(s)).map((s) => (
                              <option key={s} value={s}>{s.replaceAll("_", " ")}</option>
                            ))}
                          </select>
                        ) : (
                          <span style={{
                            padding: "4px 8px", borderRadius: 8, backgroundColor: stBg, color: stFg,
                            fontSize: 10, fontWeight: 900, letterSpacing: "0.10em", textTransform: "uppercase",
                          }}>{String(st.status || "").replaceAll("_", " ")}</span>
                        )}
                      </div>

                      {/* Subtask details */}
                      <div style={{
                        padding: "10px 16px 12px",
                        borderTop: `1px solid ${mode === "dark" ? "rgba(251,146,60,0.15)" : "rgba(234,88,12,0.08)"}`,
                        display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10,
                        flexWrap: "wrap",
                      }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          {stAssignee?.avatar ? (
                            <img src={stAssignee.avatar} alt="" style={{ width: 22, height: 22, borderRadius: 8, objectFit: "cover", border: `1px solid ${C.borderSoft}` }} />
                          ) : (
                            <div style={{ width: 22, height: 22, borderRadius: 8, border: `1px solid ${C.borderSoft}`, backgroundColor: C.surface }} />
                          )}
                          <span style={{ fontSize: 12, fontWeight: 700, color: C.text }}>{stAssignee?.name || "Unassigned"}</span>
                          <span style={{ fontSize: 11, fontWeight: 700, color: C.textMuted }}>{formatTime(Number(st.estimatedHours || 0))}</span>
                          {st.dueDate && <span style={{ fontSize: 11, fontWeight: 700, color: C.textMuted }}>{st.dueDate}</span>}
                        </div>

                        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                          <button
                            onClick={() => openLogTime(task.id, st.id)}
                            style={{
                              padding: "5px 10px", borderRadius: 8,
                              border: `1px solid ${C.borderSoft}`,
                              backgroundColor: C.successSoft, color: C.success,
                              fontSize: 10, fontWeight: 900, letterSpacing: "0.06em",
                              textTransform: "uppercase", cursor: "pointer",
                            }}
                          >Log Time</button>

                          {isTimerOnSubtask ? (
                            <>
                              <button
                                onClick={() => onStopTimerOpen()}
                                disabled={timerLoading}
                                style={{
                                  padding: "5px 10px", borderRadius: 8,
                                  border: `1px solid ${C.borderSoft}`,
                                  backgroundColor: C.dangerSoft, color: C.danger,
                                  fontSize: 10, fontWeight: 900, cursor: "pointer",
                                }}
                              >Stop</button>
                              {timerElapsed && <span style={{ fontSize: 11, fontWeight: 900, fontFamily: "monospace", color: C.danger }}>{timerElapsed}</span>}
                            </>
                          ) : (
                            <button
                              onClick={() => handleStartTimer(task.id, st.id)}
                              disabled={timerLoading || !!timerRunning}
                              style={{
                                padding: "5px 10px", borderRadius: 8,
                                border: `1px solid ${C.borderSoft}`,
                                backgroundColor: C.accentSoft, color: C.accent,
                                fontSize: 10, fontWeight: 900, cursor: timerRunning ? "not-allowed" : "pointer",
                                opacity: timerRunning ? 0.5 : 1,
                              }}
                            >Timer</button>
                          )}
                        </div>
                      </div>

                      {/* Inline log time for subtask */}
                      {logTimeTarget?.taskId === task.id && logTimeTarget?.subTaskId === st.id && (
                        <div style={{
                          padding: "10px 16px 14px",
                          borderTop: `1px solid ${mode === "dark" ? "rgba(251,146,60,0.12)" : "rgba(234,88,12,0.06)"}`,
                          display: "flex", flexDirection: "column", gap: 8,
                        }}>
                          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>
                            <input type="date" value={logTimeForm.date} max={new Date().toISOString().split("T")[0]} onChange={e => setLogTimeForm(f => ({ ...f, date: e.target.value }))}
                              style={{ padding: "7px 8px", borderRadius: 8, border: `1px solid ${logTimeForm.date > new Date().toISOString().split("T")[0] ? C.danger : C.border}`, backgroundColor: C.bg, color: C.text, fontSize: 12, colorScheme: mode }} />
                            <input type="time" value={logTimeForm.startTime} onChange={e => setLogTimeForm(f => ({ ...f, startTime: e.target.value }))}
                              style={{ padding: "7px 8px", borderRadius: 8, border: `1px solid ${C.border}`, backgroundColor: C.bg, color: C.text, fontSize: 12, colorScheme: mode }} />
                            <input type="time" value={logTimeForm.endTime} onChange={e => setLogTimeForm(f => ({ ...f, endTime: e.target.value }))}
                              style={{ padding: "7px 8px", borderRadius: 8, border: `1px solid ${C.border}`, backgroundColor: C.bg, color: C.text, fontSize: 12, colorScheme: mode }} />
                          </div>
                          {logTimeForm.date > new Date().toISOString().split("T")[0] && (
                            <span style={{ fontSize: 11, fontWeight: 700, color: C.danger }}>Cannot log time for a future date</span>
                          )}
                          <textarea placeholder="Note (required)" value={logTimeForm.note} maxLength={2000}
                            onChange={e => setLogTimeForm(f => ({ ...f, note: e.target.value }))}
                            rows={3}
                            style={{ padding: "7px 8px", borderRadius: 8, border: `1px solid ${C.border}`, backgroundColor: C.bg, color: C.text, fontSize: 12, resize: "vertical", minHeight: 60, fontFamily: "inherit" }} />
                          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                            <select value={logTimeForm.type} onChange={e => setLogTimeForm(f => ({ ...f, type: e.target.value }))}
                              style={{ padding: "7px 8px", borderRadius: 8, border: `1px solid ${C.border}`, backgroundColor: C.bg, color: C.text, fontSize: 12, colorScheme: mode }}>
                              <option value="Non-Billable">Non-Billable</option>
                              <option value="Billable">Billable</option>
                            </select>
                            <span style={{ fontSize: 11, color: C.textMuted }}>{logTimeForm.note.length}/2000</span>
                          </div>
                          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                            <button onClick={handleLogTimeSubmit} disabled={logTimeLoading || logTimeForm.date > new Date().toISOString().split("T")[0]}
                              style={{ padding: "6px 12px", borderRadius: 8, border: "none", backgroundColor: C.success, color: "#fff", fontSize: 10, fontWeight: 900, cursor: logTimeForm.date > new Date().toISOString().split("T")[0] ? "not-allowed" : "pointer", opacity: logTimeForm.date > new Date().toISOString().split("T")[0] ? 0.5 : 1 }}>
                              {logTimeLoading ? "..." : "Save"}
                            </button>
                            <button onClick={closeLogTime}
                              style={{ padding: "6px 12px", borderRadius: 8, border: `1px solid ${C.borderSoft}`, backgroundColor: C.bg, color: C.text, fontSize: 10, fontWeight: 900, cursor: "pointer" }}>
                              Cancel
                            </button>
                            {logTimeMsg && <span style={{ fontSize: 10, fontWeight: 700, color: logTimeMsg.includes("added") ? C.success : C.danger }}>{logTimeMsg}</span>}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                {subTasks.length === 0 && (
                  <div style={{
                    padding: 20, borderRadius: 14, border: `1px dashed ${C.border}`,
                    backgroundColor: C.surface, textAlign: "center",
                    fontSize: 13, fontWeight: 700, color: C.textMuted,
                  }}>
                    No sub-tasks yet
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── Time Entries Tab ── */}
          {activeSubTab === "timeEntries" && (
            <div style={{ animation: "fadeSlideIn 200ms ease" }}>
              {timeEntriesLoading ? (
                <div style={{ textAlign: "center", padding: 40, color: C.textSoft, fontSize: 13, fontWeight: 700, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
                  <div style={{
                    width: 28, height: 28, border: `3px solid ${C.borderSoft}`,
                    borderTopColor: C.accent, borderRadius: "50%",
                    animation: "spin 0.8s linear infinite",
                  }} />
                  Loading time entries...
                </div>
              ) : timeEntries.length === 0 ? (
                <div style={{
                  padding: 30, borderRadius: 14, border: `1px dashed ${C.border}`,
                  backgroundColor: C.surface, textAlign: "center",
                  fontSize: 13, fontWeight: 700, color: C.textMuted,
                }}>
                  No time entries found for the last 90 days
                </div>
              ) : (
                <>
                  {/* Summary */}
                  <div style={{
                    display: "flex", gap: 14, marginBottom: 18, flexWrap: "wrap", alignItems: "center",
                  }}>
                    <div style={{
                      padding: "12px 18px", borderRadius: 14,
                      backgroundColor: C.accentSoft, border: `1px solid ${C.borderSoft}`,
                      display: "flex", flexDirection: "column", gap: 2,
                    }}>
                      <span style={{ fontSize: 10, fontWeight: 800, color: C.textMuted, textTransform: "uppercase", letterSpacing: "0.10em" }}>Total Logged</span>
                      <span style={{ fontSize: 18, fontWeight: 900, color: C.accent }}>{formatMinutesToDisplay(totalLoggedMins)}</span>
                    </div>
                    <div style={{
                      padding: "12px 18px", borderRadius: 14,
                      backgroundColor: C.surface2, border: `1px solid ${C.borderSoft}`,
                      display: "flex", flexDirection: "column", gap: 2,
                    }}>
                      <span style={{ fontSize: 10, fontWeight: 800, color: C.textMuted, textTransform: "uppercase", letterSpacing: "0.10em" }}>Entries</span>
                      <span style={{ fontSize: 18, fontWeight: 900, color: C.text }}>{timeEntries.reduce((sum, g) => sum + g.details.length, 0)}</span>
                    </div>
                    <button
                      onClick={() => {
                        const rows = [];
                        timeEntries.forEach((group) => {
                          group.details.forEach((entry) => {
                            const te = entry.Time_Entries;
                            rows.push({
                              Date: group.entryDate,
                              User: te.Username || "",
                              "Start Time": te.Start_time || "",
                              "End Time": te.End_time || "",
                              "Total Time": formatMinutesToDisplay(te.Total_time),
                              Type: te.Type || "",
                              Note: te.Note || "",
                            });
                          });
                        });
                        const wb = XLSX.utils.book_new();
                        const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ "No time entries": "" }]);
                        ws["!cols"] = [{ wch: 14 }, { wch: 20 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 14 }, { wch: 40 }];
                        XLSX.utils.book_append_sheet(wb, ws, "Time Entries");
                        const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
                        const blob = new Blob([wbout], { type: "application/octet-stream" });
                        const safeName = (task.displayId || "task").replace(/[^a-zA-Z0-9_-]/g, "_");
                        saveAs(blob, `${safeName}_TimeEntries_${new Date().toISOString().slice(0, 10)}.xlsx`);
                      }}
                      style={{
                        marginLeft: "auto",
                        padding: "8px 14px", borderRadius: 10,
                        border: `1px solid ${C.borderSoft}`,
                        backgroundColor: C.surface2, color: C.text,
                        fontSize: 11, fontWeight: 900, letterSpacing: "0.08em",
                        textTransform: "uppercase", cursor: "pointer",
                        display: "flex", alignItems: "center", gap: 6,
                      }}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                      </svg>
                      Export
                    </button>
                  </div>

                  {/* Grouped by date */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    {timeEntries.map((group) => (
                      <div key={group.entryDate}>
                        <div style={{
                          display: "flex", justifyContent: "space-between", alignItems: "center",
                          marginBottom: 8,
                        }}>
                          <span style={{ fontSize: 12, fontWeight: 800, color: C.text }}>
                            {new Date(group.entryDate).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
                          </span>
                          <span style={{
                            fontSize: 11, fontWeight: 800, color: C.accent,
                            padding: "3px 8px", borderRadius: 8, backgroundColor: C.accentSoft,
                          }}>{formatMinutesToDisplay(group.totalTime)}</span>
                        </div>

                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                          {group.details.map((entry, idx) => {
                            const te = entry.Time_Entries;
                            return (
                              <div key={te.ROWID || idx} style={{
                                padding: "10px 14px", borderRadius: 12,
                                border: `1px solid ${C.borderSoft}`,
                                backgroundColor: C.surface,
                                display: "flex", alignItems: "center", justifyContent: "space-between",
                                gap: 12,
                              }}>
                                <div style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0, flex: 1 }}>
                                  <span style={{ fontSize: 12, fontWeight: 700, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                    {te.Note || "No note"}
                                  </span>
                                  <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                                    {te.Username && (
                                      <span style={{
                                        fontSize: 10, fontWeight: 800, color: C.accent,
                                        padding: "2px 8px", borderRadius: 6,
                                        backgroundColor: C.accentSoft,
                                      }}>{te.Username}</span>
                                    )}
                                    <span style={{ fontSize: 11, fontWeight: 700, color: C.textMuted }}>
                                      {te.Start_time} - {te.End_time}
                                    </span>
                                    <span style={{
                                      fontSize: 9, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em",
                                      padding: "2px 6px", borderRadius: 6,
                                      backgroundColor: te.Type === "Billable" ? C.successSoft : C.surface2,
                                      color: te.Type === "Billable" ? C.success : C.textMuted,
                                    }}>{te.Type}</span>
                                  </div>
                                </div>
                                <span style={{
                                  fontSize: 13, fontWeight: 900, color: C.text, whiteSpace: "nowrap",
                                }}>{formatMinutesToDisplay(te.Total_time)}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
    </>
  );
};

export default React.memo(TaskDetailModal);
