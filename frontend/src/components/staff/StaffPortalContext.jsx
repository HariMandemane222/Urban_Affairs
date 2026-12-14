import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useAuth } from "@/auth/AuthContext";
import { apiGet, apiPost } from "@/lib/api";
import {
  DEPARTMENTS,
  OFFICERS,
  STAFF_GRIEVANCES,
  STAFF_NOTIFICATIONS,
  addHours,
  findById,
  personName,
  WORKERS,
} from "@/data/staffPortal";

// DEMO permission model: which actions each staff role may take in the interface.
// Django will enforce the real permissions; this only decides which controls are shown.
export const PERMISSIONS = {
  department_admin: ["review", "assign", "reassign", "escalate", "view_all"],
  officer: ["verify_evidence", "request_rework", "reassign_worker"],
};

const StaffPortalContext = createContext(null);

const statusLabel = (status) =>
  ({
    submitted: "New",
    validated: "Awaiting Review",
    duplicate_checked: "Awaiting Review",
    classified: "Awaiting Review",
    routed: "Awaiting Review",
    under_review: "Approved",
    assigned: "Assigned",
    in_progress: "In Progress",
    evidence_submitted: "Resolution Submitted",
    officer_verified: "Awaiting Citizen Verification",
    awaiting_citizen_verification: "Awaiting Citizen Verification",
    closed: "Resolved",
    rejected: "Rejected",
    reopened: "Reopened",
  })[status] ?? status;

// In-memory staff workflow state for one portal session; lost on reload.
// Each action notes the Django endpoint it will call later.
export function StaffPortalProvider({ children }) {
  const { user } = useAuth();
  const [grievances, setGrievances] = useState(STAFF_GRIEVANCES);
  const [notifications, setNotifications] = useState(STAFF_NOTIFICATIONS[user.role] ?? []);
  const [apiEnabled, setApiEnabled] = useState(
    Boolean(user.tokens?.access && ["department_admin", "officer"].includes(user.role)),
  );
  const [loading, setLoading] = useState(
    Boolean(user.tokens?.access && ["department_admin", "officer"].includes(user.role)),
  );
  const [departmentIds, setDepartmentIds] = useState({});
  const [staffIds, setStaffIds] = useState({});
  const [staffDirectory, setStaffDirectory] = useState([]);
  const [apiError, setApiError] = useState("");
  const officer = OFFICERS.find((o) => o.name === user.name); // the signed-in officer, if any

  const mapApiGrievance = useCallback(
    (g, depMap = departmentIds, userMap = staffIds) => {
      const assignment = g.current_assignment;
      const demoPersonId = (name) =>
        [...OFFICERS, ...WORKERS].find((person) => person.name === name)?.id ?? null;
      const resolution = g.latest_resolution
        ? {
            date: g.latest_resolution.date,
            notes: g.latest_resolution.notes,
            beforeImages: g.latest_resolution.beforeImages ?? [],
            afterImages: g.latest_resolution.afterImages ?? [],
          }
        : null;
      const departmentAlias = {
        "Roads & Footpaths": "roads",
        "Public Infrastructure": "roads",
        "Solid Waste Management": "sanitation",
        "Water Supply & Drainage": "water",
        "Electrical Department": "electricity",
        "Parks & Public Spaces": "parks",
      };
      return {
        backendId: g.id,
        id: g.public_reference,
        title: g.title,
        description: g.description,
        category: g.category,
        categoryName: g.category_name,
        departmentName: g.department_name,
        locality: g.locality,
        address: g.address,
        city: g.city,
        submittedOn: g.submitted_at,
        status: statusLabel(g.status),
        systemPriority: g.system_priority?.replace(/^./, (c) => c.toUpperCase()),
        backendDepartmentId: assignment?.department ?? null,
        backendAssignmentId: assignment?.id ?? null,
        department:
          Object.entries(depMap).find(
            ([, id]) => String(id) === String(assignment?.department ?? ""),
          )?.[0] ??
          departmentAlias[g.department_name] ??
          null,
        officerId: assignment?.officer
          ? (Object.entries(userMap).find(
              ([, id]) => String(id) === String(assignment.officer),
            )?.[0] ?? demoPersonId(assignment.officer_name))
          : null,
        officerName: assignment?.officer_name || null,
        workerId: assignment?.field_worker
          ? (Object.entries(userMap).find(
              ([, id]) => String(id) === String(assignment.field_worker),
            )?.[0] ?? demoPersonId(assignment.worker_name))
          : null,
        workerName: assignment?.worker_name || null,
        images: (g.attachments ?? []).map((a) => a.url),
        history: (g.events ?? []).map((e) => ({
          date: e.created_at,
          actor: e.actor_name || "System",
          type: e.event_type,
          note: e.note || "",
        })),
        rejectionReason: g.status === "rejected" ? g.events?.at(-1)?.note : undefined,
        resolution,
        duplicateCheck: { matches: [] },
        linkedReports: [],
        urgency: g.citizen_urgency?.replace(/^./, (c) => c.toUpperCase()),
        sla: null,
      };
    },
    [departmentIds, staffIds],
  );

  useEffect(() => {
    if (!user.tokens?.access || !["department_admin", "officer"].includes(user.role)) {
      setLoading(false);
      return;
    }
    let active = true;
    const listPath = user.role === "officer" ? "/officer/grievances/" : "/admin/grievances/";
    const requests = [apiGet(listPath), apiGet("/departments/"), apiGet("/notifications/")];
    requests.push(apiGet("/admin/staff/"));
    Promise.all(requests)
      .then(([items, departments, notificationData, staff = []]) => {
        if (!active) return;
        const depMap = Object.fromEntries(departments.map((d) => [d.code.toLowerCase(), d.id]));
        const codeAliases = {
          ele: "electricity",
          electrical: "electricity",
          infrastructure: "roads",
        };
        const normalized = Object.fromEntries(
          Object.entries(depMap).map(([code, id]) => [codeAliases[code] ?? code, id]),
        );
        const userMap = Object.fromEntries(staff.map((person) => [String(person.id), person.id]));
        setStaffDirectory(staff);
        setDepartmentIds(normalized);
        setStaffIds(userMap);
        setGrievances(items.map((item) => mapApiGrievance(item, normalized, userMap)));
        setNotifications(
          notificationData.map((item) => ({
            id: item.id,
            type: item.notification_type,
            grievanceId: item.grievance_reference,
            message: item.message,
            date: item.created_at,
            read: item.is_read,
          })),
        );
        setApiEnabled(true);
        setApiError("");
        setLoading(false);
      })
      .catch((error) => {
        setGrievances([]);
        setNotifications([]);
        setStaffDirectory([]);
        setApiError(error?.message || "Could not load staff work from the server.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mapApiGrievance, user.tokens?.access, user.role]);

  const can = (action) => PERMISSIONS[user.role]?.includes(action) ?? false;
  const now = () => new Date().toISOString().slice(0, 19);
  const event = (type, note, actor = user.name) => ({ date: now(), actor, type, note });

  const update = (id, change) =>
    setGrievances((list) =>
      list.map((g) => {
        if (g.id !== id) return g;
        const { events, ...fields } = change(g); // `events` are appended to the activity history
        return { ...g, ...fields, history: [...g.history, ...events] };
      }),
    );

  // POST /api/staff/grievances/:id/approve/
  async function approve(id, { category, priority, department }) {
    const current = grievances.find((g) => g.id === id);
    if (apiEnabled && current?.backendId) {
      const result = await apiPost(`/admin/grievances/${current.backendId}/review/`, {
        action: "approve",
        category,
        priority: priority.toLowerCase(),
        department_id: current.backendDepartmentId ?? departmentIds[department],
      });
      setGrievances((list) => list.map((g) => (g.id === id ? mapApiGrievance(result) : g)));
      return;
    }
    update(id, () => ({
      status: "Approved",
      category,
      systemPriority: priority,
      department,
      events: [
        event(
          "approved",
          `Approved as ${priority} priority for ${findById(DEPARTMENTS, department).name}.`,
        ),
      ],
    }));
  }

  // POST /api/staff/grievances/:id/reject/
  async function reject(id, reason) {
    const current = grievances.find((g) => g.id === id);
    if (apiEnabled && current?.backendId) {
      const result = await apiPost(`/admin/grievances/${current.backendId}/review/`, {
        action: "reject",
        reason,
      });
      setGrievances((list) => list.map((g) => (g.id === id ? mapApiGrievance(result) : g)));
      return;
    }
    update(id, () => ({
      status: "Rejected",
      rejectionReason: reason,
      events: [
        event("rejected", `Rejected: ${reason}`),
        event(
          "citizen_notified",
          "Rejection notice with reason shown to the citizen (simulated).",
          "System",
        ),
      ],
    }));
  }

  // POST /api/staff/grievances/:id/assign/  (also used for reassignment)
  async function assign(id, { department, officerId, workerId, area, date, notes }) {
    const current = grievances.find((g) => g.id === id);
    if (apiEnabled && user.role === "officer") {
      if (!current?.backendAssignmentId) {
        throw new Error("This assignment is not available from the server. Refresh and try again.");
      }
      const result = await apiPost(
        `/officer/assignments/${current.backendAssignmentId}/reassign-worker/`,
        { field_worker_id: staffIds[workerId], notes },
      );
      setGrievances((list) => list.map((g) => (g.id === id ? mapApiGrievance(result) : g)));
      return;
    }
    if (apiEnabled && current?.backendId) {
      const result = await apiPost(`/admin/grievances/${current.backendId}/assign/`, {
        department_id: departmentIds[department],
        officer_id: staffIds[officerId],
        field_worker_id: staffIds[workerId],
        notes,
      });
      setGrievances((list) =>
        list.map((g) => (g.id === id ? mapApiGrievance(result.grievance) : g)),
      );
      return;
    }
    update(id, (g) => {
      const reassign = Boolean(g.officerId);
      const start = date || now();
      return {
        department,
        officerId,
        workerId,
        locality: area || g.locality,
        status: reassign ? g.status : "Assigned",
        sla: g.sla ?? {
          start,
          targetHours: findById(DEPARTMENTS, department).slaHours,
          deadline: addHours(start, findById(DEPARTMENTS, department).slaHours),
          escalation: null,
        },
        events: [
          event(
            reassign ? "reassigned" : "assigned",
            `${reassign ? "Reassigned" : "Assigned"} to ${personName(officerId)} · field worker ${personName(workerId)}.${notes ? ` Note: ${notes}` : ""}`,
          ),
        ],
      };
    });
  }

  // POST /api/staff/grievances/:id/escalate/
  function escalate(id, { reason, remarks, to }) {
    update(id, (g) => ({
      sla: { ...g.sla, escalation: { reason, remarks, to, date: now(), by: user.name } },
      events: [event("escalated", `Escalated to ${to}: ${reason}. ${remarks}`)],
    }));
  }

  // POST /api/staff/grievances/:id/verify-evidence/
  async function approveEvidence(id) {
    const current = grievances.find((g) => g.id === id);
    if (apiEnabled && user.role === "officer") {
      if (!current?.backendAssignmentId)
        throw new Error("This assignment is not available from the server. Refresh and try again.");
      const result = await apiPost(
        `/officer/grievances/${current.backendAssignmentId}/approve/`,
        {},
      );
      setGrievances((list) => list.map((g) => (g.id === id ? mapApiGrievance(result) : g)));
      return;
    }
    update(id, () => ({
      status: "Awaiting Citizen Verification",
      events: [
        event("evidence_approved", "Officer approved the resolution evidence."),
        event(
          "citizen_notified",
          "Resolution verification request sent to the citizen (simulated).",
          "System",
        ),
      ],
    }));
  }

  // POST /api/staff/grievances/:id/rework/
  async function requestRework(id, remarks) {
    const current = grievances.find((g) => g.id === id);
    if (apiEnabled && user.role === "officer") {
      if (!current?.backendAssignmentId)
        throw new Error("This assignment is not available from the server. Refresh and try again.");
      const result = await apiPost(`/officer/grievances/${current.backendAssignmentId}/rework/`, {
        remarks,
      });
      setGrievances((list) => list.map((g) => (g.id === id ? mapApiGrievance(result) : g)));
      return;
    }
    update(id, () => ({
      status: "In Progress",
      events: [event("rework", `Rework requested: ${remarks}`)],
    }));
  }

  const markRead = async (id) => {
    if (apiEnabled) await apiPost(`/notifications/${id}/read/`, {});
    setNotifications((list) => list.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };
  const markAllRead = async () => {
    if (apiEnabled) await apiPost("/notifications/read-all/", {});
    setNotifications((list) => list.map((n) => ({ ...n, read: true })));
  };

  // Officers see only grievances assigned to them; admins see the whole zone.
  const visible = can("view_all")
    ? grievances
    : grievances.filter((g) => g.officerId === officer?.id);

  const value = {
    role: user.role,
    officer,
    can,
    grievances: visible,
    getGrievance: (id) => visible.find((g) => g.id === id),
    approve,
    reject,
    assign,
    escalate,
    approveEvidence,
    requestRework,
    notifications,
    markRead,
    markAllRead,
    unreadCount: notifications.filter((n) => !n.read).length,
    apiEnabled,
    loading,
    apiError,
    staffDirectory,
  };
  return <StaffPortalContext.Provider value={value}>{children}</StaffPortalContext.Provider>;
}

export function useStaffPortal() {
  return useContext(StaffPortalContext);
}
