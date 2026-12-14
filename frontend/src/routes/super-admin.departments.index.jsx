import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { DemoNote, Panel, PortalHeading } from "@/components/portal/PortalUI";
import { useSuperAdmin } from "@/components/superadmin/SuperAdminContext";
import { DepartmentDialog } from "@/components/superadmin/DepartmentForm";
import { ActiveBadge } from "@/components/superadmin/SuperAdminUI";
import { DEPARTMENT_PERFORMANCE } from "@/data/superAdmin";

export const Route = createFileRoute("/super-admin/departments/")({
  head: () => ({
    meta: [
      { title: "Departments — Super Admin · Urban Affairs" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DepartmentsPage,
});

function DepartmentsPage() {
  const { departments, users } = useSuperAdmin();
  const [creating, setCreating] = useState(false);
  const count = (id, role) => users.filter((u) => u.department === id && u.role === role).length;
  const departmentAdmin = (department) =>
    users.find(
      (user) =>
        user.role === "department_admin" &&
        (user.department === department.id || user.departmentIds?.includes(department.backendId)),
    );
  return (
    <>
      <PortalHeading
        eyebrow="Super Admin"
        title="Departments"
        actions={
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="rounded-sm bg-charcoal px-5 py-3 text-sm font-semibold text-ivory"
          >
            Create department
          </button>
        }
      >
        Municipal departments, their admins, staff and performance.
      </PortalHeading>
      <Panel>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[50rem] text-left text-sm">
            <thead className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                {[
                  "Department",
                  "Department Admin",
                  "Officers",
                  "Field workers",
                  "Grievances (2026)",
                  "SLA compliance",
                  "Status",
                ].map((h) => (
                  <th key={h} className="px-4 py-3 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {departments.map((d) => {
                const perf = DEPARTMENT_PERFORMANCE.find((p) => p.id === d.id);
                return (
                  <tr key={d.id}>
                    <td className="px-4 py-3">
                      <Link
                        to="/super-admin/departments/$id"
                        params={{ id: d.id }}
                        className="font-semibold hover:underline"
                      >
                        {d.name}
                      </Link>
                      <br />
                      <span className="text-xs text-muted-foreground">{d.code}</span>
                    </td>
                    <td className="px-4 py-3">
                      {departmentAdmin(d)?.name ?? users.find((u) => u.id === d.adminId)?.name ?? (
                        <span className="text-destructive">Not assigned</span>
                      )}
                    </td>
                    <td className="px-4 py-3">{count(d.id, "officer")}</td>
                    <td className="px-4 py-3">{count(d.id, "field_worker")}</td>
                    <td className="px-4 py-3">
                      {perf ? perf.received.toLocaleString("en-IN") : "—"}
                    </td>
                    <td className="px-4 py-3">{perf ? `${perf.sla}%` : "—"}</td>
                    <td className="px-4 py-3">
                      <ActiveBadge active={d.active} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
      <DemoNote className="mt-6">Changes are kept in this browser session only.</DemoNote>
      {creating && <DepartmentDialog open existing={null} onClose={() => setCreating(false)} />}
    </>
  );
}
