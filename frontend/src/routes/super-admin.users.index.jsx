import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { DemoNote, Panel, PortalHeading } from "@/components/portal/PortalUI";
import { ConfirmDialog } from "@/components/fieldworker/FieldWorkerUI";
import { useSuperAdmin } from "@/components/superadmin/SuperAdminContext";
import { StaffFields } from "@/components/superadmin/StaffForm";
import {
  ActiveBadge,
  PAGE_SIZE,
  Pagination,
  SearchField,
  SelectField,
} from "@/components/superadmin/SuperAdminUI";
import { formatDateTime } from "@/data/citizenPortal";
import { ALL_ROLES, filterUsers, validateStaff } from "@/data/superAdmin";

const text = (v, d) => (typeof v === "string" ? v : d);
export const Route = createFileRoute("/super-admin/users/")({
  validateSearch: (s) => ({
    q: text(s["q"], ""),
    role: text(s["role"], "all"),
    department: text(s["department"], "all"),
    status: text(s["status"], "all"),
    page: Number(s["page"]) || 1,
  }),
  head: () => ({
    meta: [
      { title: "Users and Roles — Super Admin · Urban Affairs" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: UsersPage,
});

const EMPTY = { name: "", email: "", phone: "", password: "", role: "", department: "" };

function UsersPage() {
  const filters = Route.useSearch();
  const nav = Route.useNavigate();
  const goTo = useNavigate();
  const { users, departments, createStaff } = useSuperAdmin();
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const set = (change) =>
    nav({ to: ".", search: (prev) => ({ ...prev, page: 1, ...change }), replace: true });
  const shown = filterUsers(users, filters);
  const page = Math.min(filters.page, Math.max(1, Math.ceil(shown.length / PAGE_SIZE)));
  const deptName = (id) => departments.find((d) => d.id === id)?.name ?? "—";

  async function save() {
    const found = validateStaff(form, users);
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      const id = await createStaff({
        ...form,
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
      });
      setCreating(false);
      setForm(EMPTY);
      goTo({ to: "/super-admin/users/$id", params: { id } });
    } catch (error) {
      setErrors({ form: error?.message || "Account could not be created." });
    }
  }

  return (
    <>
      <PortalHeading
        eyebrow="Super Admin"
        title="Users and Roles"
        actions={
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="rounded-sm bg-charcoal px-5 py-3 text-sm font-semibold text-ivory"
          >
            Create staff account
          </button>
        }
      >
        Every account on the platform. Citizens register themselves on the public site; staff
        accounts are created here.
      </PortalHeading>
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SearchField value={filters.q} onChange={(q) => set({ q })} placeholder="Name or email" />
        <SelectField
          id="role"
          label="Role"
          value={filters.role}
          onChange={(role) => set({ role })}
          allLabel="All roles"
          options={Object.entries(ALL_ROLES)}
        />
        <SelectField
          id="department"
          label="Department"
          value={filters.department}
          onChange={(department) => set({ department })}
          allLabel="All departments"
          options={departments.map((d) => [d.id, d.name])}
        />
        <SelectField
          id="status"
          label="Status"
          value={filters.status}
          onChange={(status) => set({ status })}
          allLabel="All statuses"
          options={[
            ["active", "Active"],
            ["inactive", "Inactive"],
          ]}
        />
      </div>
      <Panel>
        {shown.length === 0 ? (
          <p className="px-5 py-10 text-center text-muted-foreground">
            No users match these filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[46rem] text-left text-sm">
              <thead className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  {["Name", "Role", "Department", "Status", "Created", "Last active"].map((h) => (
                    <th key={h} className="px-4 py-3 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((x) => (
                  <tr key={x.id}>
                    <td className="px-4 py-3">
                      <Link
                        to="/super-admin/users/$id"
                        params={{ id: x.id }}
                        className="font-semibold underline-offset-4 hover:underline"
                      >
                        {x.name}
                      </Link>
                      <br />
                      <span className="text-xs text-muted-foreground">{x.email}</span>
                    </td>
                    <td className="px-4 py-3">{ALL_ROLES[x.role]}</td>
                    <td className="px-4 py-3">{deptName(x.department)}</td>
                    <td className="px-4 py-3">
                      <ActiveBadge active={x.status === "active"} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">{x.createdOn}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {x.lastActive ? formatDateTime(x.lastActive) : "Never"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} total={shown.length} onPage={(p) => set({ page: p })} />
      </Panel>
      <DemoNote className="mt-6">
        Staff identity, role, password and account status are saved to the Urban Affairs server.
        Department routing is managed through assignments.
      </DemoNote>
      <ConfirmDialog
        open={creating}
        title="Create staff account"
        confirmLabel="Create account"
        onCancel={() => {
          setCreating(false);
          setErrors({});
        }}
        onConfirm={save}
      >
        <StaffFields form={form} setForm={setForm} errors={errors} departments={departments} />
      </ConfirmDialog>
    </>
  );
}
