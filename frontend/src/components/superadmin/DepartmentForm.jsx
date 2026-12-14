import { useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/fieldworker/FieldWorkerUI";
import { TextField } from "@/components/forms/TextField";
import { useSuperAdmin } from "@/components/superadmin/SuperAdminContext";

// Create/edit department dialog. `existing` is null when creating.
export function DepartmentDialog({ open, existing, onClose }) {
  const { departments, saveDepartment } = useSuperAdmin();
  const [form, setForm] = useState({ name: "", code: "", description: "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    setForm(
      existing
        ? {
            name: existing.name,
            code: existing.code,
            description: existing.description ?? existing.head ?? "",
          }
        : { name: "", code: "", description: "" },
    );
    setErrors({});
  }, [existing, open]);
  const field = (key) => ({
    id: `dept-${key}`,
    value: form[key],
    error: errors[key],
    onChange: (e) => setForm((current) => ({ ...current, [key]: e.target.value })),
  });

  async function save() {
    const found = {};
    if (form.name.trim().length < 3) found.name = "Enter the department name.";
    if (!/^[A-Za-z]{2,5}$/.test(form.code.trim())) found.code = "Use a 2–5 letter code.";
    else if (!existing && departments.some((d) => d.id === form.code.trim().toLowerCase()))
      found.code = "This code is already used.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      const saved = await saveDepartment(
        {
          name: form.name.trim(),
          code: form.code.trim().toUpperCase(),
          description: form.description.trim(),
        },
        existing,
      );
      onClose(saved);
    } catch (error) {
      setErrors({ submit: error.message || "Could not save the department. Please try again." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <ConfirmDialog
      open={open}
      title={existing ? "Edit department" : "Create department"}
      confirmLabel={existing ? "Save changes" : "Create department"}
      onCancel={onClose}
      onConfirm={save}
      confirmDisabled={saving}
    >
      <div className="space-y-4">
        <TextField label="Department name" {...field("name")} />
        <TextField label="Short code" {...field("code")} />
        <TextField
          label="Description (optional)"
          as="textarea"
          rows={3}
          {...field("description")}
        />
        {errors.submit && (
          <p role="alert" className="text-sm text-destructive">
            {errors.submit}
          </p>
        )}
      </div>
    </ConfirmDialog>
  );
}
