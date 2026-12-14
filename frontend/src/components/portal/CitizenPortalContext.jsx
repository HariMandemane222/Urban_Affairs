import { createContext, useContext, useEffect, useState } from "react";
import { useAuth } from "@/auth/AuthContext";
import { CITIZEN_GRIEVANCES, CITIZEN_NOTIFICATIONS, CITIZEN_PROFILE } from "@/data/citizenPortal";
import { apiGet, apiPatch, apiPost, apiUpload } from "@/lib/api";

// DEMO state for the citizen portal. Changes live in memory only and disappear on reload;
// each action below marks where a Django REST call will go later.
const CitizenPortalContext = createContext(null);
const DEFAULT_NOTIFICATION_PREFERENCES = {
  statusUpdates: true,
  verification: true,
  email: true,
  sms: false,
};

export function CitizenPortalProvider({ children }) {
  const { user } = useAuth();
  const apiEnabled = Boolean(user?.tokens?.access && user.role === "citizen");
  const [grievances, setGrievances] = useState(CITIZEN_GRIEVANCES);
  const [notifications, setNotifications] = useState(CITIZEN_NOTIFICATIONS);
  const [profile, setProfile] = useState(CITIZEN_PROFILE);
  const [notificationPreferences, setNotificationPreferences] = useState(
    DEFAULT_NOTIFICATION_PREFERENCES,
  );
  const [apiError, setApiError] = useState("");

  useEffect(() => {
    if (!apiEnabled) return undefined;
    let active = true;
    Promise.all([apiGet("/grievances/"), apiGet("/notifications/"), apiGet("/auth/me/")])
      .then(([data, notificationData, account]) => {
        if (active) {
          setGrievances(data.map(mapApiGrievance));
          setNotifications(notificationData.map(mapApiNotification));
          setProfile({
            fullName: account.full_name,
            email: account.email,
            mobile: account.phone || "",
            city: account.city || "",
            address: account.address || "",
          });
          setNotificationPreferences({
            ...DEFAULT_NOTIFICATION_PREFERENCES,
            ...(account.notification_preferences || {}),
          });
          setApiError("");
        }
      })
      .catch((error) => {
        if (active) {
          setGrievances([]);
          setNotifications([]);
          setApiError(error?.message || "Could not load your account data from the server.");
        }
      });
    if (!apiEnabled) {
      setProfile({
        fullName: user.name,
        email: user.email,
        mobile: "",
        city: "",
        address: "",
      });
    }
    return () => {
      active = false;
    };
  }, [apiEnabled, user]);

  const notify = (type, grievanceId, message) =>
    setNotifications((list) => [
      {
        id: `n${Date.now()}${list.length}`,
        type,
        grievanceId,
        message,
        date: new Date().toISOString(),
        read: false,
      },
      ...list,
    ]);

  const updateGrievance = (id, change) =>
    setGrievances((list) => list.map((g) => (g.id === id ? { ...g, ...change(g) } : g)));

  const addEvent = (g, stage, note) => [
    ...g.timeline,
    { stage, note, date: new Date().toISOString() },
  ];

  // POST /api/citizen/grievances/
  async function addGrievance(grievance) {
    if (apiEnabled) {
      const formData = new FormData();
      formData.set("title", grievance.title);
      formData.set("description", grievance.description);
      formData.set("category", grievance.category);
      formData.set("city", grievance.city);
      formData.set("locality", grievance.locality);
      formData.set("address", grievance.address);
      const [latitude, longitude] =
        grievance.coordinates?.split(",").map((value) => value.trim()) ?? [];
      if (latitude) formData.set("latitude", latitude);
      if (longitude) formData.set("longitude", longitude);
      formData.set("citizen_urgency", (grievance.citizenUrgency || "medium").toLowerCase());
      grievance.photos?.forEach(
        (photo) => photo.file && formData.append("uploaded_attachments", photo.file),
      );
      const saved = await apiUpload("/grievances/", formData);
      const mapped = mapApiGrievance(saved);
      setGrievances((list) => [mapped, ...list]);
      return mapped;
    }
    setGrievances((list) => [grievance, ...list]);
    if (grievance.status === "Linked") {
      notify(
        "duplicate_linked",
        grievance.id,
        `Your report was linked to ${grievance.linkedTo} as supporting evidence.`,
      );
    } else {
      notify(
        "id_generated",
        grievance.id,
        `Your report "${grievance.title}" received reference number ${grievance.id}.`,
      );
    }
    return grievance;
  }

  // POST /api/citizen/grievances/:id/verify/
  async function confirmResolution(id) {
    const current = grievances.find((g) => g.id === id);
    if (apiEnabled) {
      if (!current?.backendId)
        throw new Error("This grievance is not available from the server. Refresh and try again.");
      const saved = await apiPost(`/grievances/${current.backendId}/confirm/`, {});
      setGrievances((list) => list.map((g) => (g.id === id ? mapApiGrievance(saved) : g)));
      notify("closed", id, `Grievance ${id} is closed after your confirmation.`);
      return;
    }
    updateGrievance(id, (g) => ({
      status: "Resolved",
      timeline: [
        ...addEvent(g, "citizen_verification", "You confirmed the issue was fixed."),
        {
          stage: "closed",
          note: "Grievance closed after your confirmation.",
          date: new Date().toISOString(),
        },
      ],
    }));
    notify("closed", id, `Grievance ${id} is closed after your confirmation.`);
  }

  // POST /api/citizen/grievances/:id/reopen/
  async function reopenGrievance(id, remarks) {
    const current = grievances.find((g) => g.id === id);
    if (apiEnabled) {
      if (!current?.backendId)
        throw new Error("This grievance is not available from the server. Refresh and try again.");
      const saved = await apiPost(`/grievances/${current.backendId}/reopen/`, { remarks });
      setGrievances((list) => list.map((g) => (g.id === id ? mapApiGrievance(saved) : g)));
      notify("reopened", id, `Grievance ${id} was reopened and sent back to the department.`);
      return;
    }
    updateGrievance(id, (g) => ({
      status: "Reopened",
      reopenRemarks: remarks,
      timeline: addEvent(g, "reopened", `You reported: ${remarks}`),
    }));
    notify("reopened", id, `Grievance ${id} was reopened and sent back to the department.`);
  }

  // POST /api/citizen/grievances/:id/feedback/
  async function submitFeedback(id, feedback) {
    const current = grievances.find((g) => g.id === id);
    if (apiEnabled) {
      if (!current?.backendId)
        throw new Error("This grievance is not available from the server. Refresh and try again.");
      const saved = await apiPost(`/grievances/${current.backendId}/feedback/`, feedback);
      updateGrievance(id, () => ({ feedback: saved }));
      return;
    }
    updateGrievance(id, () => ({ feedback }));
  }

  const markRead = async (id) => {
    if (apiEnabled) await apiPost(`/notifications/${id}/read/`, {});
    setNotifications((list) => list.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };
  const markAllRead = async () => {
    if (apiEnabled) await apiPost("/notifications/read-all/", {});
    setNotifications((list) => list.map((n) => ({ ...n, read: true })));
  };

  async function saveNotificationPreferences(preferences) {
    if (apiEnabled) await apiPatch("/auth/me/", { notification_preferences: preferences });
    setNotificationPreferences(preferences);
  }

  const value = {
    grievances,
    notifications,
    profile,
    setProfile,
    notificationPreferences,
    saveNotificationPreferences,
    addGrievance,
    apiEnabled,
    apiError,
    confirmResolution,
    reopenGrievance,
    submitFeedback,
    markRead,
    markAllRead,
    unreadCount: notifications.filter((n) => !n.read).length,
    getGrievance: (id) => grievances.find((g) => g.id === id),
  };
  return <CitizenPortalContext.Provider value={value}>{children}</CitizenPortalContext.Provider>;
}

function mapApiGrievance(grievance) {
  const statusLabels = {
    submitted: "Pending",
    validated: "Pending",
    duplicate_checked: "Pending",
    classified: "Pending",
    routed: "Pending",
    under_review: "Pending",
    assigned: "In Progress",
    in_progress: "In Progress",
    evidence_submitted: "Awaiting Verification",
    officer_verified: "Awaiting Verification",
    awaiting_citizen_verification: "Awaiting Verification",
    closed: "Resolved",
    reopened: "Reopened",
    rejected: "Rejected",
    linked: "Linked",
    rework_required: "In Progress",
  };
  return {
    backendId: grievance.id,
    id: grievance.public_reference,
    title: grievance.title,
    description: grievance.description,
    category: grievance.category,
    city: grievance.city,
    locality: grievance.locality ?? "",
    address: grievance.address,
    coordinates:
      grievance.latitude && grievance.longitude
        ? `${grievance.latitude}, ${grievance.longitude}`
        : null,
    submittedOn: grievance.submitted_at,
    status: statusLabels[grievance.status] ?? grievance.status,
    department: grievance.department_name ?? "Awaiting routing",
    images: (grievance.attachments ?? []).map((attachment) => attachment.url),
    resolution: grievance.latest_resolution
      ? {
          date: grievance.latest_resolution.date,
          notes: grievance.latest_resolution.notes,
          beforeImages: grievance.latest_resolution.beforeImages ?? [],
          afterImages: grievance.latest_resolution.afterImages ?? [],
        }
      : null,
    feedback: grievance.feedback ?? null,
    timeline: (grievance.events ?? []).map((event) => ({
      stage: event.to_status === "submitted" ? "submitted" : event.event_type,
      date: event.created_at,
      note: event.note,
    })),
  };
}

function mapApiNotification(notification) {
  return {
    id: notification.id,
    type: notification.notification_type,
    grievanceId: notification.grievance_reference,
    message: notification.message,
    date: notification.created_at,
    read: notification.is_read,
  };
}

export function useCitizenPortal() {
  return useContext(CitizenPortalContext);
}
