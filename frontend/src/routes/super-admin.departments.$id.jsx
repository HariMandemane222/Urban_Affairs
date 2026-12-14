import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { DemoNote, Panel, PortalHeading } from "@/components/portal/PortalUI";
import { ConfirmDialog } from "@/components/fieldworker/FieldWorkerUI";
import { StatGrid } from "@/components/staff/StaffUI";
import { useSuperAdmin } from "@/components/superadmin/SuperAdminContext";
import { DepartmentDialog } from "@/components/superadmin/DepartmentForm";
import { ActiveBadge } from "@/components/superadmin/SuperAdminUI";
import { slaState } from "@/data/staffPortal";
import { ALL_ROLES, DEPARTMENT_PERFORMANCE, MONITORED_GRIEVANCES } from "@/data/superAdmin";

export const Route = createFileRoute("/super-admin/departments/$id")({
  head: () => ({
    meta: [
      { title: "Department — Super Admin · Urban Affairs" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DepartmentDetail,
});

function DepartmentDetail() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const { departments, users, areas, setDepartmentActive, assignDepartmentAdmin } = useSuperAdmin();
  const [editing, setEditing] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [actionError, setActionError] = useState("");
  const [savingStatus, setSavingStatus] = useState(false);
  const [assigningAdmin, setAssigningAdmin] = useState(false);
  const dept = departments.find((d) => d.id === id);
  if (!dept)
    return (
      <p className="py-16 text-center">
        Department not found.{" "}
        <Link to="/super-admin/departments" className="underline">
          Back
        </Link>
      </p>
    );

  const perf = DEPARTMENT_PERFORMANCE.find((p) => p.id === id);
  const staff = users.filter((u) => u.department === id && u.role !== "citizen");
  const open = MONITORED_GRIEVANCES.filter(
    (g) => g.department === id && !["Resolved", "Rejected"].includes(g.status),
  );
  const overdue = open.filter((g) => ["breached", "escalated"].includes(slaState(g)));
  const admins = users.filter(
    (user) => user.role === "department_admin" && user.status !== "inactive",
  );
  const currentAdmin = users.find(
    (user) =>
      user.role === "department_admin" &&
      (user.id === dept.adminId ||
        user.department === dept.id ||
        user.departmentIds?.includes(dept.backendId)),
  );

  return (
    <>
      <Link
        to="/super-admin/departments"
        className="text-sm text-muted-foreground hover:text-charcoal"
      >
        ← Departments
      </Link>
      <PortalHeading
        eyebrow={`${dept.code} · created ${dept.createdOn}`}
        title={dept.name}
        actions={
          <>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="rounded-sm bg-charcoal px-5 py-3 text-sm font-semibold text-ivory"
            >
              Edit department
            </button>
            <button
              type="button"
              onClick={() => setToggling(true)}
              className="rounded-sm border border-charcoal px-5 py-3 text-sm font-semibold"
            >
              {dept.active ? "Deactivate" : "Reactivate"}
            </button>
          </>
        }
      >
        <ActiveBadge active={dept.active} /> ·{" "}
        {dept.description || "No department description provided."}
      </PortalHeading>
      <div className="space-y-6">
        <StatGrid
          stats={[
            { label: "Received (2026)", value: perf?.received.toLocaleString("en-IN") ?? "0" },
            {
              label: "Resolved",
              value: perf?.resolved.toLocaleString("en-IN") ?? "0",
              accent: "border-sage",
            },
            {
              label: "Avg. resolution",
              value: perf ? `${perf.avgDays} d` : "—",
              accent: "border-periwinkle",
            },
            {
              label: "SLA compliance",
              value: perf ? `${perf.sla}%` : "—",
              accent: "border-chartreuse",
            },
            { label: "Open in sample", value: open.length, accent: "border-rose" },
            { label: "Overdue in sample", value: overdue.length, accent: "border-destructive" },
          ]}
        />
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Department administrator">
            <div className="space-y-4 p-5">
              <label htmlFor="department-admin" className="eyebrow block text-muted-foreground">
                Assign active administrator
              </label>
              <select
                id="department-admin"
                value={currentAdmin?.id ?? ""}
                onChange={async (event) => {
                  setAssigningAdmin(true);
                  setActionError("");
                  try {
                    await assignDepartmentAdmin(dept, event.target.value);
                  } catch (error) {
                    setActionError(
                      error.message || "Could not assign the department administrator.",
                    );
                  } finally {
                    setAssigningAdmin(false);
                  }
                }}
                disabled={assigningAdmin || admins.length === 0}
                className="w-full rounded-sm border border-input bg-card px-4 py-3"
              >
                <option value="">Choose an administrator</option>
                {admins.map((admin) => (
                  <option key={admin.id} value={admin.id}>
                    {admin.name} · {admin.email}
                  </option>
                ))}
              </select>
              {actionError && (
                <p role="alert" className="text-sm text-destructive">
                  {actionError}
                </p>
              )}
              {admins.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Create an active Department Admin account first.
                </p>
              )}
            </div>
          </Panel>
          <Panel title={`Staff (${staff.length})`}>
            {staff.length === 0 ? (
              <p className="px-5 py-6 text-sm text-muted-foreground">No staff assigned yet.</p>
            ) : (
              <ul className="divide-y divide-border">
                {staff.map((s) => (
                  <li
                    key={s.id}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3 text-sm"
                  >
                    <span className="min-w-0">
                      <Link
                        to="/super-admin/users/$id"
                        params={{ id: s.id }}
                        className="font-semibold hover:underline"
                      >
                        {s.name}
                      </Link>{" "}
                      <span className="text-muted-foreground">· {ALL_ROLES[s.role]}</span>
                    </span>
                    <ActiveBadge active={s.status === "active"} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Service areas covered">
            <ul className="divide-y divide-border">
              {areas.map((a) => (
                <li key={a.id} className="px-5 py-3 text-sm">
                  <strong>{a.name}</strong> · {a.city || "City not set"} · {a.ward} ·{" "}
                  {a.zone || "Zone not set"}
                </li>
              ))}
            </ul>
            <p className="px-5 py-3 text-xs text-muted-foreground">
              Service areas are not linked to departments in the current database schema.
            </p>
          </Panel>
        </div>
      </div>
      <DemoNote className="mt-6">
        Operational work (review, assignment, escalation) stays with this department's admin and
        officers.
      </DemoNote>
      {editing && (
        <DepartmentDialog
          open
          existing={dept}
          onClose={(saved) => {
            setEditing(false);
            if (saved?.id && saved.id !== id)
              navigate({ to: "/super-admin/departments/$id", params: { id: saved.id } });
          }}
        />
      )}
      <ConfirmDialog
        open={toggling}
        title={dept.active ? "Deactivate this department?" : "Reactivate this department?"}
        confirmLabel={dept.active ? "Deactivate" : "Reactivate"}
        onCancel={() => {
          setToggling(false);
          setActionError("");
        }}
        confirmDisabled={savingStatus}
        onConfirm={async () => {
          setSavingStatus(true);
          setActionError("");
          try {
            await setDepartmentActive(dept, !dept.active);
            setToggling(false);
          } catch (error) {
            setActionError(error.message || "Could not update the department status.");
          } finally {
            setSavingStatus(false);
          }
        }}
      >
        <p>
          {dept.active
            ? "New grievances will no longer be routed to this department. Existing records are kept."
            : "The department will receive new grievances again."}
        </p>
        {actionError && (
          <p role="alert" className="text-sm text-destructive">
            {actionError}
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
