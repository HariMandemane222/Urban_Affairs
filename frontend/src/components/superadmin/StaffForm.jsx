import { TextField } from "@/components/forms/TextField";
import { SelectField } from "@/components/superadmin/SuperAdminUI";
import { STAFF_ROLES } from "@/data/superAdmin";

// Fields for creating or editing a staff account (used inside a ConfirmDialog)
export function StaffFields({ form, setForm, errors, departments = [] }) {
  const text = (key) => ({
    id: `staff-${key}`,
    value: form[key],
    error: errors[key],
    onChange: (e) => setForm((current) => ({ ...current, [key]: e.target.value })),
  });
  return (
    <div className="space-y-4">
      <TextField label="Full name" {...text("name")} />
      <TextField label="Work email" type="email" {...text("email")} />
      <TextField label="Phone (optional)" {...text("phone")} />
      {Object.prototype.hasOwnProperty.call(form, "password") && (
        <TextField label="Initial password" type="password" {...text("password")} />
      )}
      <SelectField
        id="staff-role"
        label="Role"
        value={form.role}
        error={errors.role}
        onChange={(role) => setForm((current) => ({ ...current, role }))}
        options={[["", "Choose a role"], ...Object.entries(STAFF_ROLES)]}
      />
      <SelectField
        id="staff-department"
        label="Department"
        value={form.department || ""}
        error={errors.department}
        onChange={(department) => setForm((current) => ({ ...current, department }))}
        options={[
          ["", "Choose a department"],
          ...departments.map((d) => [String(d.backendId ?? d.id), d.name]),
        ]}
      />
      <p className="text-sm text-muted-foreground">
        Department access controls which work a department administrator can review and assign.
      </p>
    </div>
  );
}
