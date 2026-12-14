import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { DemoNote, Panel, PortalHeading } from "@/components/portal/PortalUI";
import { ConfirmDialog } from "@/components/fieldworker/FieldWorkerUI";
import { useSuperAdmin } from "@/components/superadmin/SuperAdminContext";
import { StaffFields } from "@/components/superadmin/StaffForm";
import { ActiveBadge } from "@/components/superadmin/SuperAdminUI";
import { formatDateTime } from "@/data/citizenPortal";
import { ALL_ROLES, AUDIT_TYPES, STAFF_ROLES, validateStaff } from "@/data/superAdmin";

export const Route = createFileRoute("/super-admin/users/$id")({
  head: () => ({
    meta: [
      { title: "User details — Super Admin · Urban Affairs" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: UserDetail,
});

function UserDetail() {
  const { id } = Route.useParams();
  const { users, departments, audit, updateUser, setUserStatus } = useSuperAdmin();
  const person = users.find((x) => String(x.id) === String(id));
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [toggling, setToggling] = useState(false);

  if (!person)
    return (
      <p className="py-16 text-center">
        User not found.{" "}
        <Link to="/super-admin/users" className="underline">
          Back to users
        </Link>
      </p>
    );
  const isStaff = Boolean(STAFF_ROLES[person.role]);
  const active = person.status === "active";
  const rows = [
    ["Email", person.email],
    ["Phone", person.phone || "—"],
    ["Role", ALL_ROLES[person.role]],
    [
      "Department",
      departments.find(
        (d) =>
          String(d.id) === String(person.department) ||
          String(d.backendId) === String(person.department),
      )?.name ?? "—",
    ],
    ["Status", <ActiveBadge key="s" active={active} />],
    ["Account created", person.createdOn],
    ["Last activity", person.lastActive ? formatDateTime(person.lastActive) : "Never signed in"],
  ];
  const history = audit.filter((l) => l.target === person.name);

  async function save() {
    const found = validateStaff(form, users, person.id);
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      await updateUser(person, {
        ...form,
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
      });
      setEditing(false);
    } catch (error) {
      setErrors({ form: error?.message || "Account could not be updated." });
    }
  }

  return (
    <>
      <Link to="/super-admin/users" className="text-sm text-muted-foreground hover:text-charcoal">
        ← Users and Roles
      </Link>
      <PortalHeading
        eyebrow={ALL_ROLES[person.role]}
        title={person.name}
        actions={
          isStaff && (
            <>
              <button
                type="button"
                onClick={() => {
                  setForm({
                    name: person.name,
                    email: person.email,
                    phone: person.phone,
                    role: person.role,
                    department: person.department,
                  });
                  setEditing(true);
                }}
                className="rounded-sm bg-charcoal px-5 py-3 text-sm font-semibold text-ivory"
              >
                Edit user
              </button>
              <button
                type="button"
                onClick={() => setToggling(true)}
                className="rounded-sm border border-charcoal px-5 py-3 text-sm font-semibold"
              >
                {active ? "Deactivate account" : "Activate account"}
              </button>
            </>
          )
        }
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Account details">
          <dl className="divide-y divide-border px-5">
            {rows.map(([k, v]) => (
              <div key={k} className="grid gap-1 py-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
                <dt className="eyebrow text-[0.7rem] text-muted-foreground">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Panel>
        <Panel title="Account history">
          {history.length === 0 ? (
            <p className="px-5 py-6 text-sm text-muted-foreground">No recorded changes.</p>
          ) : (
            <ul className="divide-y divide-border">
              {history.map((l) => (
                <li key={l.id} className="px-5 py-3 text-sm">
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(l.date)} · {l.actor} · {AUDIT_TYPES[l.type]}
                  </p>
                  <p>{l.note}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
      {!isStaff && (
        <DemoNote className="mt-6">
          {person.role === "citizen"
            ? "Citizen accounts are managed by the citizen through the public site."
            : "Super Admin accounts are provisioned by the platform operator."}
        </DemoNote>
      )}
      <ConfirmDialog
        open={editing}
        title="Edit user"
        confirmLabel="Save changes"
        onCancel={() => {
          setEditing(false);
          setErrors({});
        }}
        onConfirm={save}
      >
        {form && (
          <StaffFields form={form} setForm={setForm} errors={errors} departments={departments} />
        )}
      </ConfirmDialog>
      <ConfirmDialog
        open={toggling}
        title={active ? "Deactivate this account?" : "Activate this account?"}
        confirmLabel={active ? "Deactivate" : "Activate"}
        onCancel={() => setToggling(false)}
        onConfirm={async () => {
          try {
            await setUserStatus(person, active ? "inactive" : "active");
            setToggling(false);
          } catch (error) {
            setErrors({ form: error?.message || "Account status could not be changed." });
            setToggling(false);
          }
        }}
      >
        <p>
          {active
            ? `${person.name} will no longer be able to sign in. Their past work stays on record.`
            : `${person.name} will be able to sign in again.`}
        </p>
      </ConfirmDialog>
    </>
  );
}
