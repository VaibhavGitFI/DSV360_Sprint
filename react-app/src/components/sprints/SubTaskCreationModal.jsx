import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useTheme } from "@mui/material/styles";
import { HIDDEN_STATUSES } from "../../context/AppStateContext";
import DateInput from "./DateInput";

const SubTaskCreationModal = ({
  open,
  onClose,
  users = [],
  TaskStatus,
  story,
  task,
  onSubmit, // (payload) => void
}) => {
  const muiTheme = useTheme();
  const mode = muiTheme?.palette?.mode === "dark" ? "dark" : "light";
  const [isSubmitting, setIsSubmitting] = useState(false);

  const C = useMemo(() => {
    const light = {
      surface: "#FFFFFF",
      surface2: "#FCF8F8",
      border: "rgba(0,0,0,0.12)",
      borderSoft: "rgba(0,0,0,0.08)",
      text: "#000000",
      muted: "rgba(0,0,0,0.65)",
      primary: "#9CAB84",
      overlay: "rgba(0,0,0,0.55)",
    };
    const dark = {
      surface: "#191919",
      surface2: "#191919",
      border: "rgba(255,255,255,0.14)",
      borderSoft: "rgba(255,255,255,0.10)",
      text: "#FFFFFF",
      muted: "rgba(255,255,255,0.70)",
      primary: "#E3651D",
      overlay: "rgba(0,0,0,0.78)",
    };
    return mode === "dark" ? dark : light;
  }, [mode]);

  const [form, setForm] = useState({
    title: "",
    status: TaskStatus?.NOT_STARTED || "NOT_STARTED",
    estHours: 2,
    estMinutes: 0,
    assigneeId: "",
    dueDate: "",
  });

  useEffect(() => {
    if (!open) return;

    setForm({
      title: "",
      status: TaskStatus?.NOT_STARTED || "NOT_STARTED",
      estHours: 2,
      estMinutes: 0,
      assigneeId: "",
      dueDate: "",
    });

    const onEsc = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onEsc);

    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onEsc);
      document.body.style.overflow = prev;
    };
  }, [open, onClose, TaskStatus]);

  if (!open || !story || !task) return null;

  const label = {
    fontSize: 11,
    fontWeight: 900,
    letterSpacing: "0.18em",
    textTransform: "uppercase",
    color: C.text,
    marginBottom: 8,
  };

  const inputBase = {
    width: "100%",
    padding: "12px 14px",
    borderRadius: 16,
    border: `1px solid ${C.border}`,
    backgroundColor: C.surface2,
    color: C.text,
    outline: "none",
    fontWeight: 800,
    fontSize: 13,
  };

  const selectBase = {
    ...inputBase,
    appearance: "none",
    cursor: "pointer",
  };

  const closeBtn = {
    width: 42,
    height: 42,
    borderRadius: 16,
    border: `1px solid ${C.borderSoft}`,
    backgroundColor: C.surface,
    color: C.text,
    display: "grid",
    placeItems: "center",
    cursor: "pointer",
  };

  const btn = (variant) => {
    const primary = variant === "primary";
    return {
      flex: primary ? 2 : 1,
      padding: "12px 14px",
      borderRadius: 18,
      border: `1px solid ${primary ? "transparent" : C.border}`,
      backgroundColor: primary ? C.primary : C.surface,
      color: primary ? (mode === "dark" ? "#FFFFFF" : "#000000") : C.text,
      fontSize: 11,
      fontWeight: 900,
      letterSpacing: "0.18em",
      textTransform: "uppercase",
      cursor: "pointer",
    };
  };

  const submit = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (!form.title.trim()) return;
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onSubmit?.({
        title: form.title.trim(),
        status: form.status || (TaskStatus?.NOT_STARTED || "NOT_STARTED"),
        estimatedHours: (Number(form.estHours) || 0) + (Number(form.estMinutes) || 0) / 60,
        assigneeId: form.assigneeId || "",
        dueDate: form.dueDate || "",
      });
    } finally { setIsSubmitting(false); }
  };

  return createPortal(
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        backgroundColor: C.overlay,
        backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 18,
      }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 560,
          backgroundColor: C.surface,
          border: `1px solid ${C.border}`,
          borderRadius: 24,
          boxShadow: mode === "dark" ? "0 24px 80px rgba(0,0,0,0.7)" : "0 24px 80px rgba(0,0,0,0.18)",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
        }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div
          style={{
            padding: 18,
            backgroundColor: C.surface2,
            borderBottom: `1px solid ${C.border}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
            <div style={{ fontSize: 11, fontWeight: 900, letterSpacing: "0.18em", textTransform: "uppercase", color: C.text }}>
              Create Sub-task
            </div>
            <div style={{ fontSize: 12, fontWeight: 800, color: C.text, opacity: 0.75 }}>
              For: {story.displayId} → {task.displayId} — {task.title}
            </div>
          </div>

          <button onClick={onClose} style={closeBtn} aria-label="Close">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={submit} style={{ padding: 18, display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <div style={label}>Sub-task title</div>
            <input
              autoFocus
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g. Add validation"
              style={inputBase}
              required
            />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <div>
              <div style={label}>Status</div>
              <select value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))} style={selectBase}>
                {Object.values(TaskStatus || {}).filter((s) => !HIDDEN_STATUSES.includes(s)).map((s) => (
                  <option key={s} value={s}>
                    {String(s).replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div style={label}>Est. time</div>
              <div style={{ display: "flex", gap: 8 }}>
                <div style={{ flex: 1 }}>
                  <input
                    type="number"
                    min={0}
                    max={999}
                    value={form.estHours}
                    onChange={(e) => setForm((p) => ({ ...p, estHours: e.target.value }))}
                    style={inputBase}
                    placeholder="0"
                  />
                  <div style={{ fontSize: 9, fontWeight: 800, color: C.muted, marginTop: 4, textAlign: "center", textTransform: "uppercase", letterSpacing: "0.1em" }}>Hours</div>
                </div>
                <div style={{ flex: 1 }}>
                  <input
                    type="number"
                    min={0}
                    max={59}
                    value={form.estMinutes}
                    onChange={(e) => setForm((p) => ({ ...p, estMinutes: Math.min(59, Math.max(0, Number(e.target.value) || 0)) }))}
                    style={inputBase}
                    placeholder="0"
                  />
                  <div style={{ fontSize: 9, fontWeight: 800, color: C.muted, marginTop: 4, textAlign: "center", textTransform: "uppercase", letterSpacing: "0.1em" }}>Minutes</div>
                </div>
              </div>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <div>
              <div style={label}>Assignee</div>
              <select value={form.assigneeId} onChange={(e) => setForm((p) => ({ ...p, assigneeId: e.target.value }))} style={selectBase}>
                <option value="">Unassigned</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div style={label}>Due date</div>
              <DateInput
                isDark={mode === "dark"}
                value={form.dueDate}
                onChange={(e) => setForm((p) => ({ ...p, dueDate: e.target.value }))}
                style={{ ...inputBase, fontSize: 12, fontWeight: 900 }}
              />
            </div>
          </div>

          <div style={{ paddingTop: 14, borderTop: `1px solid ${C.border}`, display: "flex", gap: 12 }}>
            <button type="button" onClick={onClose} style={btn("secondary")}>
              Cancel
            </button>
            <button type="submit" disabled={isSubmitting} style={{ ...btn("primary"), opacity: isSubmitting ? 0.6 : 1, pointerEvents: isSubmitting ? "none" : "auto" }}>
              {isSubmitting ? "Creating..." : "Create Sub-task"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};

export default SubTaskCreationModal;
