import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useAuth } from "@/auth/AuthContext";
import { apiGet, apiPost, apiUpload } from "@/lib/api";
import { WORKER_NOTIFICATIONS, WORKER_PROFILE, WORKER_TASKS, emptyDraft } from "@/data/fieldWorker";

const FieldWorkerContext = createContext(null);

// In-memory task state for one Field Worker session; lost on reload.
// Each action notes the Django endpoint it will call later. Photos are local browser previews only.
export function FieldWorkerProvider({ children }) {
  const { user } = useAuth();
  const [tasks, setTasks] = useState(WORKER_TASKS);
  const [notifications, setNotifications] = useState(WORKER_NOTIFICATIONS);
  const [drafts, setDrafts] = useState({}); // unsent resolution drafts, keyed by task id
  const [tasksLoaded, setTasksLoaded] = useState(false);
  const [apiError, setApiError] = useState("");
  const [apiEnabled, setApiEnabled] = useState(
    Boolean(user?.tokens?.access && user.role === "field_worker"),
  );
  const [profile, setProfile] = useState(WORKER_PROFILE);
  const me = user?.name ?? WORKER_PROFILE.name;

  const mapStatus = useCallback(
    (status) =>
      ({
        new_assignment: "New Assignment",
        accepted: "Accepted",
        in_progress: "In Progress",
        submitted_for_verification: "Submitted for Verification",
        rework_required: "Rework Required",
        verified: "Verified",
      })[status] ?? status,
    [],
  );
  const mapTask = useCallback(
    (task) => ({
      backendId: task.assignment_id,
      id: `FT-${task.assignment_id}`,
      grievanceId: task.grievance_id,
      title: task.title,
      description: task.description,
      category: task.category,
      priority: task.priority.replace(/^./, (c) => c.toUpperCase()),
      locality: task.locality || "Not provided",
      address: task.address,
      department: task.department,
      officer: task.officer,
      assignedOn: task.assigned_on,
      deadline: task.deadline,
      slaHours: task.sla_hours ?? 48,
      status: mapStatus(task.status),
      startedOn: task.started_on,
      instructions:
        task.notes || "Follow the assignment instructions and document the work clearly.",
      images: (task.citizen_photos ?? []).map((photo) => ({
        url: photo.url,
        name: photo.caption || "citizen-photo",
      })),
      progress: (task.progress ?? []).map((item) => ({ ...item, photos: [] })),
      submissions: (task.submissions ?? []).map((submission) => ({
        ...submission,
        beforePhotos: (submission.beforePhotos ?? []).map((photo) => ({
          url: photo.url,
          name: photo.caption || "before-evidence",
        })),
        afterPhotos: (submission.afterPhotos ?? []).map((photo) => ({
          url: photo.url,
          name: photo.caption || "after-evidence",
        })),
      })),
      history: task.history ?? [],
      citizenClosed: (task.history ?? []).some((item) => item.type === "citizen_confirm"),
      declineReason: "",
    }),
    [mapStatus],
  );
  useEffect(() => {
    if (!user?.tokens?.access || user.role !== "field_worker") {
      setTasksLoaded(true);
      return;
    }
    let active = true;
    Promise.all([apiGet("/worker/tasks/"), apiGet("/notifications/")])
      .then(([items, notificationData]) => {
        if (active) {
          setTasks(items.map(mapTask));
          setNotifications(
            notificationData.map((item) => ({
              id: item.id,
              type: item.notification_type,
              taskId: item.grievance_reference,
              message: item.message,
              date: item.created_at,
              read: item.is_read,
            })),
          );
          setApiError("");
          setProfile((current) => ({ ...current, id: user.id, name: user.name }));
          setApiEnabled(true);
          setTasksLoaded(true);
        }
      })
      .catch((error) => {
        if (active) {
          setTasks([]);
          setNotifications([]);
          setApiError(error?.message || "Could not load your tasks from the server.");
          setTasksLoaded(true);
        }
      });
    return () => {
      active = false;
    };
  }, [mapTask, user?.tokens?.access, user?.role, user?.id, user?.name]);
  const now = () => new Date().toISOString().slice(0, 19);
  const event = (type, note) => ({ date: now(), actor: me, type, note });

  const update = (id, change) =>
    setTasks((list) =>
      list.map((t) => {
        if (t.id !== id) return t;
        const { events = [], ...fields } = change(t); // events are appended, never replaced
        return { ...t, ...fields, history: [...t.history, ...events] };
      }),
    );

  // POST /api/field-worker/tasks/:id/accept/
  const accept = async (id) => {
    const task = tasks.find((item) => item.id === id);
    if (apiEnabled && task?.backendId) {
      const result = await apiPost(`/worker/tasks/${task.backendId}/accept/`, {});
      setTasks((list) => list.map((item) => (item.id === id ? mapTask(result) : item)));
      return;
    }
    update(id, () => ({ status: "Accepted", events: [event("accepted", "Assignment accepted.")] }));
  };

  // POST /api/field-worker/tasks/:id/decline/  — returns the task to the officer for reassignment
  const decline = async (id, reason) => {
    const task = tasks.find((item) => item.id === id);
    if (apiEnabled && task?.backendId) {
      await apiPost(`/worker/tasks/${task.backendId}/decline/`, { reason });
      setTasks((list) =>
        list.map((item) =>
          item.id === id ? { ...item, status: "Declined", declineReason: reason } : item,
        ),
      );
      return;
    }
    update(id, () => ({
      status: "Declined",
      declineReason: reason,
      events: [
        event("declined", `Assignment declined: ${reason}`),
        {
          date: now(),
          actor: "System",
          type: "notified",
          note: "Officer notified to reassign (simulated).",
        },
      ],
    }));
  };

  // POST /api/field-worker/tasks/:id/start/
  const start = async (id) => {
    const task = tasks.find((item) => item.id === id);
    if (apiEnabled && task?.backendId) {
      const result = await apiPost(`/worker/tasks/${task.backendId}/start/`, {});
      setTasks((list) => list.map((item) => (item.id === id ? mapTask(result) : item)));
      return;
    }
    update(id, () => ({
      status: "In Progress",
      startedOn: now(),
      events: [event("started", "Work started on site.")],
    }));
  };

  // POST /api/field-worker/tasks/:id/resume/  (after a rework request)
  const resume = async (id) => {
    const task = tasks.find((item) => item.id === id);
    if (apiEnabled && task?.backendId) {
      const result = await apiPost(`/worker/tasks/${task.backendId}/resume/`, {});
      setTasks((list) => list.map((item) => (item.id === id ? mapTask(result) : item)));
      return;
    }
    update(id, () => ({
      status: "In Progress",
      events: [event("resumed", "Work resumed after rework request.")],
    }));
  };

  // POST /api/field-worker/tasks/:id/progress/
  const addProgress = async (id, { type, note, photos }) => {
    const task = tasks.find((item) => item.id === id);
    if (apiEnabled && task?.backendId) {
      const body = new FormData();
      body.append("update_type", type);
      body.append("note", note);
      photos.forEach((photo) => photo.file && body.append("photos", photo.file));
      const result = await apiUpload(`/worker/tasks/${task.backendId}/progress/`, body);
      setTasks((list) => list.map((item) => (item.id === id ? mapTask(result) : item)));
      return;
    }
    update(id, (t) => ({
      progress: [...t.progress, { date: now(), type, note, photos }],
      events: [
        event(
          "progress",
          `${note}${photos.length ? ` (${photos.length} photo${photos.length > 1 ? "s" : ""})` : ""}`,
        ),
      ],
    }));
  };

  const saveDraft = (id, draft) => setDrafts((all) => ({ ...all, [id]: draft }));
  const getDraft = (id) => drafts[id] ?? emptyDraft();

  // POST /api/field-worker/tasks/:id/submit-resolution/  — adds a new submission; earlier ones stay in history.
  // This does NOT resolve the grievance: the officer must verify, then the citizen must confirm.
  async function submitResolution(id, before) {
    const draft = getDraft(id);
    const task = tasks.find((item) => item.id === id);
    if (apiEnabled && task?.backendId) {
      const body = new FormData();
      body.append("work_performed", draft.workPerformed);
      body.append("resolution_summary", draft.resolution);
      body.append("materials_used", draft.materials);
      body.append("completion_date", draft.completionDate);
      body.append("remarks", draft.remarks);
      draft.inspectionPhotos.forEach(
        (photo) => photo.file && body.append("inspection_photos", photo.file),
      );
      draft.afterPhotos.forEach((photo) => photo.file && body.append("after_photos", photo.file));
      const result = await apiUpload(`/worker/tasks/${task.backendId}/submit-resolution/`, body);
      setTasks((list) => list.map((item) => (item.id === id ? mapTask(result) : item)));
      setDrafts((all) => ({ ...all, [id]: undefined }));
      return;
    }
    update(id, (t) => {
      const number = t.submissions.length + 1;
      return {
        status: "Submitted for Verification",
        submissions: [
          ...t.submissions,
          {
            id: `S${number}`,
            date: now(),
            beforePhotos: before,
            afterPhotos: draft.afterPhotos,
            workPerformed: draft.workPerformed,
            resolution: draft.resolution,
            materials: draft.materials,
            completionDate: draft.completionDate,
            remarks: draft.remarks,
            outcome: "pending",
          },
        ],
        events: [
          event(
            "submitted",
            `${number > 1 ? "Revised resolution" : "Resolution"} submitted for officer verification (submission ${number}).`,
          ),
          {
            date: now(),
            actor: "System",
            type: "notified",
            note: "Officer notified to verify the evidence (simulated).",
          },
        ],
      };
    });
    setDrafts((all) => ({ ...all, [id]: undefined }));
  }

  const markRead = async (id) => {
    if (apiEnabled) await apiPost(`/notifications/${id}/read/`, {});
    setNotifications((list) => list.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };
  const markAllRead = async () => {
    if (apiEnabled) await apiPost("/notifications/read-all/", {});
    setNotifications((list) => list.map((n) => ({ ...n, read: true })));
  };

  const value = {
    profile,
    apiEnabled,
    apiError,
    tasksLoaded,
    tasks,
    getTask: (id) => tasks.find((t) => t.id === id),
    accept,
    decline,
    start,
    resume,
    addProgress,
    getDraft,
    saveDraft,
    submitResolution,
    notifications,
    markRead,
    markAllRead,
    unreadCount: notifications.filter((n) => !n.read).length,
  };
  return <FieldWorkerContext.Provider value={value}>{children}</FieldWorkerContext.Provider>;
}

export const useFieldWorker = () => useContext(FieldWorkerContext);
