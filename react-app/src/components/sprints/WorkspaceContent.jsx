// ../components/sprints/WorkspaceContent.jsx
import React, { useMemo, useState, useRef, useCallback, useEffect } from "react";
import { useTheme } from "@mui/material/styles";
import TimelineModule from "./TimelineModule";

const getUI = (theme) => {
  const isDark = theme?.palette?.mode === "dark";
  return {
    isDark,
    fontFamily: theme?.typography?.fontFamily,
    C: {
      base: theme?.palette?.background?.default || (isDark ? "#121212" : "#fafafa"),
      surface: theme?.palette?.background?.paper || (isDark ? "#1d1d1d" : "#ffffff"),
      surface2: isDark ? "#191919" : "#FCF8F8",
      border: theme?.palette?.divider || (isDark ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.12)"),
      borderSoft: isDark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.08)",
      text: isDark ? "#FFFFFF" : "#000000",
      muted: isDark ? "rgba(255,255,255,0.70)" : "rgba(0,0,0,0.65)",
      surface0: "rgba(255,255,255,0)",
      accentA: isDark ? "#E3651D" : "#9CAB84",
      danger: isDark ? "#750E21" : "#FD7979",
      combo: { todo: "#4E56C0", prog: "#9B5DE0", rev: "#D78FEE", qa: "#FDCFFA" },
    },
  };
};

const DONE_STATUSES = ["DONE", "CLOSED", "UAT_APPROVED_BY_CLIENT"];

const WorkspaceContent = ({
  activeTab,
  columns,
  sprintStories,
  backlogStories,
  epics,
  sprints,
  users,
  selectedIssueId,
  setSelectedIssueId,
  getPriorityConfig,
  assignStoryToSprint,
  updateStoryStatus,
  handleOpenCreate,
  activeSprint,
  TaskStatus,
  isEmployee,
  storyPagination,
  loadMoreStories,
  loadingMore,
}) => {
  const theme = useTheme();
  const { C, fontFamily } = getUI(theme);

  const columnColor = (status) => {
    if (status === TaskStatus.TODO || status === TaskStatus.NOT_STARTED) return C.combo.todo;
    if (status === TaskStatus.IN_PROGRESS || status === TaskStatus.WIP) return C.combo.prog;
    if (status === TaskStatus.CODE_REVIEW || status === TaskStatus.UNDER_INTERNAL_TESTING) return C.combo.rev;
    if (status === TaskStatus.QA || status === TaskStatus.RELEASED_FOR_UAT) return C.combo.qa;
    if (status === TaskStatus.BLOCKED || status === TaskStatus.PENDING_FROM_ZOHO || status === TaskStatus.PENDING_FROM_CLIENT) return C.danger;
    if (status === TaskStatus.DONE || status === TaskStatus.UAT_APPROVED_BY_CLIENT || status === TaskStatus.CLOSED) return C.accentA;
    return C.combo.todo;
  };

  // Drag & drop state
  const [dragOverStatus, setDragOverStatus] = useState(null);
  const boardScrollRef = useRef(null);
  const autoScrollRAF = useRef(null);
  const isDragging = useRef(false);

  const SCROLL_ZONE = 120;
  const SCROLL_SPEED = 18;

  const handleAutoScroll = useCallback((e) => {
    const container = boardScrollRef.current;
    if (!container || !isDragging.current) return;

    const rect = container.getBoundingClientRect();
    const x = e.clientX;

    cancelAnimationFrame(autoScrollRAF.current);

    const distFromLeft = x - rect.left;
    const distFromRight = rect.right - x;

    if (distFromLeft < SCROLL_ZONE) {
      const intensity = 1 - distFromLeft / SCROLL_ZONE;
      const step = () => {
        if (!isDragging.current) return;
        container.scrollLeft -= SCROLL_SPEED * intensity;
        autoScrollRAF.current = requestAnimationFrame(step);
      };
      autoScrollRAF.current = requestAnimationFrame(step);
    } else if (distFromRight < SCROLL_ZONE) {
      const intensity = 1 - distFromRight / SCROLL_ZONE;
      const step = () => {
        if (!isDragging.current) return;
        container.scrollLeft += SCROLL_SPEED * intensity;
        autoScrollRAF.current = requestAnimationFrame(step);
      };
      autoScrollRAF.current = requestAnimationFrame(step);
    }
  }, []);

  const handleDragStart = (e, storyId, currentStatus) => {
    e.dataTransfer.setData("storyId", storyId);
    e.dataTransfer.setData("fromStatus", currentStatus);
    e.dataTransfer.effectAllowed = "move";
    isDragging.current = true;
  };

  const handleDragOver = (e, status) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOverStatus(status);
  };

  const handleDragLeave = () => {
    setDragOverStatus(null);
  };

  const stopAutoScroll = useCallback(() => {
    isDragging.current = false;
    cancelAnimationFrame(autoScrollRAF.current);
  }, []);

  const handleDragEnd = useCallback(() => {
    stopAutoScroll();
    setDragOverStatus(null);
  }, [stopAutoScroll]);

  useEffect(() => {
    return () => cancelAnimationFrame(autoScrollRAF.current);
  }, []);

  const handleDrop = (e, targetStatus) => {
    e.preventDefault();
    stopAutoScroll();
    setDragOverStatus(null);
    const storyId = e.dataTransfer.getData("storyId");
    const fromStatus = e.dataTransfer.getData("fromStatus");
    if (storyId && fromStatus !== targetStatus && typeof updateStoryStatus === "function") {
      updateStoryStatus(storyId, targetStatus);
    }
  };

  // Keep layout identical: board/backlog/timeline/capacity
  const shellStyle = useMemo(
    () => ({
      backgroundColor: C.base,
      color: C.text,
      fontFamily,
    }),
    [C.base, C.text, fontFamily]
  );

  return (
    <main
      ref={boardScrollRef}
      className={`flex-1 overflow-y-auto flex flex-col custom-scrollbar ${
        activeTab === "board" || activeTab === "timeline" ? "overflow-x-auto" : ""
      }`}
      style={shellStyle}
      onDragOver={activeTab === "board" ? handleAutoScroll : undefined}
    >
      {/* =========================
          BOARD
      ========================= */}
      {activeTab === "board" ? (
        <div className="p-6 flex flex-col gap-4 h-full min-w-max">
          {/* Sprint Progress Bar */}
          {sprintStories.length > 0 && (() => {
            const totalPts = sprintStories.reduce((s, st) => s + (st.points || 0), 0);
            const donePts = sprintStories.filter((s) => DONE_STATUSES.includes(s.status)).reduce((sum, s) => sum + (s.points || 0), 0);
            const pct = totalPts > 0 ? Math.round((donePts / totalPts) * 100) : 0;
            const doneCount = sprintStories.filter((s) => DONE_STATUSES.includes(s.status)).length;
            const daysLeft = activeSprint?.endDate
              ? Math.max(0, Math.ceil((new Date(activeSprint.endDate) - new Date()) / 86400000))
              : null;
            return (
              <div className="flex items-center gap-4 px-3 py-2 rounded-lg flex-shrink-0"
                style={{ backgroundColor: C.surface, opacity: 0.9 }}>
                <span className="text-[12px] font-semibold" style={{ color: C.text }}>{pct}%</span>
                <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: C.borderSoft, minWidth: 100, maxWidth: 240 }}>
                  <div className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${pct}%`, backgroundColor: pct >= 100 ? "#22c55e" : C.accentA }} />
                </div>
                <span className="text-[10px] font-medium" style={{ color: C.muted }}>{donePts}/{totalPts} SP</span>
                <span className="text-[10px] font-medium" style={{ color: C.muted }}>{doneCount}/{sprintStories.length} stories</span>
                {daysLeft !== null && (
                  <span className="text-[10px] font-medium"
                    style={{ color: daysLeft <= 3 ? C.danger : C.muted }}>
                    {daysLeft === 0 ? "Due today" : `${daysLeft}d left`}
                  </span>
                )}
              </div>
            );
          })()}

          <div className="flex gap-6 flex-1">
          {columns.map((col) => {
            const items = sprintStories.filter((s) => s.status === col.status);
            const accent = columnColor(col.status);

            return (
              <div
                key={col.status}
                className="w-80 flex-shrink-0 flex flex-col rounded-2xl overflow-hidden border"
                style={{
                  borderColor: dragOverStatus === col.status ? columnColor(col.status) : C.border,
                  backgroundColor: C.surface,
                  transition: "border-color 200ms",
                  boxShadow: dragOverStatus === col.status ? `0 0 0 2px ${columnColor(col.status)}40` : "none",
                }}
                onDragOver={(e) => handleDragOver(e, col.status)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, col.status)}
              >
                <div style={{ height: 3, backgroundColor: accent, opacity: 0.7 }} />

                <div className="px-4 py-3 border-b" style={{ borderColor: C.borderSoft, backgroundColor: C.base }}>
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2.5">
                      <h3 className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: C.muted }}>
                        {col.title}
                      </h3>
                      <span
                        className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold"
                        style={{ backgroundColor: C.borderSoft, color: C.text }}
                      >
                        {items.length}
                      </span>
                    </div>

                    {!isEmployee && (
                      <button
                        onClick={() => handleOpenCreate("STORY", undefined, col.status)}
                        className="w-7 h-7 rounded-lg text-sm flex items-center justify-center transition-opacity hover:opacity-80"
                        style={{ backgroundColor: accent + "20", color: accent }}
                        title="Create in this column"
                      >
                        +
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex-1 p-4">
                  <div className="flex-1 space-y-3 overflow-y-auto no-scrollbar pb-20">
                    {items.map((story) => {
                      const assignee = users.find((u) => u.id === story.assigneeId);
                      const prio = getPriorityConfig(story.priority);
                      const isSelected = selectedIssueId === story.id;

                      return (
                        <div
                          key={story.id}
                          draggable
                          onDragStart={(e) => handleDragStart(e, story.id, col.status)}
                          onDragEnd={handleDragEnd}
                          onClick={() => setSelectedIssueId(story.id)}
                          className="p-3 rounded-xl border transition-all cursor-grab flex flex-col gap-2"
                          style={{
                            backgroundColor: C.surface,
                            borderColor: isSelected ? accent : C.borderSoft,
                            borderLeftWidth: 3,
                            borderLeftColor: isSelected ? accent : (accent + "60"),
                            boxShadow: isSelected
                              ? `0 0 0 1px ${accent}30`
                              : "0 1px 3px rgba(0,0,0,0.04), 0 1px 2px rgba(0,0,0,0.02)",
                          }}
                        >
                          <h4 className="text-[13px] font-medium line-clamp-2 leading-snug" style={{ color: C.text }}>
                            {story.title}
                          </h4>

                          {story.tasks && story.tasks.length > 0 && (() => {
                            const done = story.tasks.filter(t => t.status === "DONE" || t.status === "CLOSED").length;
                            const total = story.tasks.length;
                            const pct = Math.round((done / total) * 100);
                            return (
                              <div className="flex items-center gap-2">
                                <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ backgroundColor: C.borderSoft }}>
                                  <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: done === total ? "#22c55e" : accent }} />
                                </div>
                                <span className="text-[9px] font-medium whitespace-nowrap" style={{ color: C.muted }}>{done}/{total}</span>
                              </div>
                            );
                          })()}

                          <div className="flex justify-between items-center">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[9px] font-medium px-1.5 py-0.5 rounded" style={{ backgroundColor: accent + "18", color: accent }}>
                                {prio.icon} {story.priority?.charAt(0)}
                              </span>
                              <span className="text-[9px] font-medium px-1.5 py-0.5 rounded" style={{ backgroundColor: C.borderSoft, color: C.muted }}>
                                {story.displayId}
                              </span>
                              <span className="text-[9px] font-medium px-1.5 py-0.5 rounded" style={{ backgroundColor: C.borderSoft, color: C.muted }}>
                                {story.points} SP
                              </span>
                            </div>

                            <div className="flex items-center gap-1" title={assignee?.name || "Unassigned"}>
                              {assignee?.avatar ? (
                                <img src={assignee.avatar} className="w-5 h-5 rounded-full" style={{ border: `1.5px solid ${C.borderSoft}` }} alt={assignee.name} />
                              ) : (
                                <div className="w-5 h-5 rounded-full" style={{ backgroundColor: C.borderSoft }} />
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {items.length === 0 && (
                      <div
                        className="py-10 text-center rounded-xl"
                        style={{ backgroundColor: C.base, opacity: 0.5 }}
                      >
                        <p className="text-[10px] font-normal uppercase tracking-wider" style={{ color: C.muted }}>
                          No items yet
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          </div>
        </div>
      ) : /* =========================
            BACKLOG
          ========================= */
      activeTab === "backlog" ? (
        <div className="flex-1 flex flex-col h-full bg-transparent">
          <div
            className="px-8 py-6 flex-shrink-0 flex justify-between items-center border-b"
            style={{ borderColor: C.border, backgroundColor: C.surface }}
          >
            <div>
              <h2 className="text-[22px] font-bold tracking-tight" style={{ color: C.text }}>
                Product Backlog
              </h2>
              <p className="text-[13px] mt-1" style={{ color: C.muted }}>
                Strategic scope pool awaiting cycle operationalization.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-[11px] font-bold uppercase" style={{ color: C.muted }}>
                Pool Size:
              </span>
              <div
                className="px-3 py-1 rounded-lg text-[13px] font-bold border"
                style={{ backgroundColor: C.base, borderColor: C.borderSoft, color: C.text }}
              >
                {backlogStories.length}
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-8 py-4 space-y-1 custom-scrollbar pb-20">
            {backlogStories.map((story) => {
              const epic = epics.find((e) => e.id === story.epicId);

              return (
                <div
                  key={story.id}
                  className="group flex items-center justify-between p-3.5 rounded-xl border transition-all cursor-pointer hover:shadow-sm"
                  style={{ borderColor: C.borderSoft, backgroundColor: C.surface }}
                  onClick={() => setSelectedIssueId(story.id)}
                >
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center border text-xs"
                      style={{ backgroundColor: C.base, borderColor: C.borderSoft, color: C.text }}
                    >
                      📌
                    </div>

                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-[11px] font-bold uppercase tracking-tighter px-1.5 py-0.5 rounded-md" style={{ color: "#FFFFFF", backgroundColor: C.accentA }}>
                          {story.displayId}
                        </span>

                        {epic && (
                          <span
                            className="px-2 py-0.5 rounded text-[9px] font-bold uppercase border"
                            style={{ backgroundColor: C.base, borderColor: C.borderSoft, color: C.text }}
                          >
                            {epic.title}
                          </span>
                        )}

                        <span
                          className="px-2 py-0.5 rounded text-[9px] font-bold uppercase border"
                          style={{ backgroundColor: C.surface0, borderColor: C.borderSoft, color: C.text }}
                        >
                          {story.status}
                        </span>
                      </div>

                      <h4 className="text-[15px] font-semibold truncate" style={{ color: C.text }}>
                        {story.title}
                      </h4>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div
                      className="px-2 py-0.5 rounded text-[11px] font-bold border"
                      style={{ backgroundColor: C.base, borderColor: C.borderSoft, color: C.text }}
                    >
                      {story.points} SP
                    </div>

                    <select
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => {
                        assignStoryToSprint(story.id, e.target.value);
                        if (e.target.value && story.status === TaskStatus.BACKLOG) updateStoryStatus(story.id, TaskStatus.NOT_STARTED);
                      }}
                      className="rounded-lg px-3 py-2 text-[11px] font-bold uppercase outline-none border cursor-pointer"
                      style={{ backgroundColor: C.base, borderColor: C.borderSoft, color: C.text }}
                    >
                      <option value="">Deploy to Cycle...</option>
                      {sprints.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })}

            {/* Load More */}
            {storyPagination?.hasMore && (
              <div className="flex justify-center py-4">
                <button
                  onClick={loadMoreStories}
                  disabled={loadingMore}
                  className="px-6 py-2.5 rounded-xl text-[12px] font-bold border transition-all"
                  style={{
                    borderColor: C.borderSoft, backgroundColor: C.surface, color: C.text,
                    opacity: loadingMore ? 0.6 : 1, cursor: loadingMore ? "wait" : "pointer",
                  }}
                >
                  {loadingMore ? "Loading..." : `Load More (${storyPagination.total - backlogStories.length - (sprintStories?.length || 0)} remaining)`}
                </button>
              </div>
            )}
          </div>
        </div>
      ) : /* =========================
            TIMELINE (NEW)
          ========================= */
      activeTab === "timeline" ? (
        <TimelineModule
          activeSprint={activeSprint}
          stories={sprintStories}
          users={users}
          TaskStatus={TaskStatus}
          selectedIssueId={selectedIssueId}
          setSelectedIssueId={setSelectedIssueId}
        />
      ) : null}
    </main>
  );
};

export default React.memo(WorkspaceContent);
