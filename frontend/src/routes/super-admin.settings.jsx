import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { TextField, inputClass } from "@/components/forms/TextField";
import { DemoNote, Panel, PortalHeading } from "@/components/portal/PortalUI";
import { useSuperAdmin } from "@/components/superadmin/SuperAdminContext";
import { SelectField } from "@/components/superadmin/SuperAdminUI";

export const Route = createFileRoute("/super-admin/settings")({
  head: () => ({
    meta: [
      { title: "Platform Settings — Super Admin · Urban Affairs" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PlatformSettings,
});

// One settings section with its own local copy and Save button
function Section({ title, onSave, children, valid = true }) {
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  return (
    <Panel title={title}>
      <form
        className="space-y-4 p-5"
        onChange={() => setSaved(false)}
        onSubmit={async (e) => {
          e.preventDefault();
          if (valid) {
            setError("");
            try {
              await onSave();
              setSaved(true);
            } catch (saveError) {
              setError(saveError?.message || "Settings could not be saved. Please try again.");
            }
          }
        }}
      >
        {children}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={!valid}
            className="rounded-sm bg-charcoal px-5 py-2.5 text-sm font-semibold text-ivory disabled:opacity-40"
          >
            Save {title.toLowerCase()}
          </button>
          {saved && (
            <span role="status" className="text-sm">
              Saved successfully.
            </span>
          )}
          {error && (
            <span role="alert" className="text-sm text-destructive">
              {error}
            </span>
          )}
        </div>
      </form>
    </Panel>
  );
}

const Toggle = ({ label, checked, onChange }) => (
  <label className="flex cursor-pointer items-center justify-between gap-4 border-b border-border py-3 last:border-0">
    <span>{label}</span>
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="h-5 w-5 accent-charcoal"
    />
  </label>
);

function PlatformSettings() {
  const { settings, saveSettings } = useSuperAdmin();
  const [info, setInfo] = useState({
    name: settings.name,
    city: settings.city,
    corporation: settings.corporation,
    supportEmail: settings.supportEmail,
    helpline: settings.helpline,
  });
  const [categories, setCategories] = useState(settings.categories);
  const [newCategory, setNewCategory] = useState("");
  const [priorities, setPriorities] = useState(settings.priorities);
  const [notifications, setNotifications] = useState(settings.notifications);
  const [general, setGeneral] = useState(settings.general);
  useEffect(() => {
    setInfo({
      name: settings.name,
      city: settings.city,
      corporation: settings.corporation,
      supportEmail: settings.supportEmail,
      helpline: settings.helpline,
    });
    setCategories(settings.categories);
    setPriorities(settings.priorities);
    setNotifications(settings.notifications);
    setGeneral(settings.general);
  }, [settings]);
  const infoValid = info.name.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(info.supportEmail);

  function addCategory() {
    const name = newCategory.trim();
    if (name.length < 3 || categories.some((c) => c.name.toLowerCase() === name.toLowerCase()))
      return;
    setCategories([
      ...categories,
      { slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), name, active: true },
    ]);
    setNewCategory("");
  }

  return (
    <>
      <PortalHeading eyebrow="Super Admin" title="Platform Settings">
        Configuration for the whole platform. Department-level work settings stay with Department
        Admins.
      </PortalHeading>
      <DemoNote className="mb-6">
        Settings are stored in the configured database. Notification delivery depends on the
        corresponding messaging service being configured.
      </DemoNote>
      <div className="grid gap-6 xl:grid-cols-2">
        <Section
          title="Platform information"
          valid={Boolean(infoValid)}
          onSave={() => saveSettings("Platform information", info)}
        >
          {[
            ["name", "Platform name"],
            ["corporation", "Municipal corporation"],
            ["city", "City"],
            ["supportEmail", "Support email"],
            ["helpline", "Helpline number"],
          ].map(([k, l]) => (
            <TextField
              key={k}
              id={`info-${k}`}
              label={l}
              value={info[k]}
              onChange={(e) => setInfo({ ...info, [k]: e.target.value })}
              error={
                k === "supportEmail" && !infoValid
                  ? "Enter a valid email and platform name."
                  : undefined
              }
            />
          ))}
        </Section>
        <Section
          title="Grievance categories"
          onSave={() => saveSettings("Grievance categories", { categories })}
        >
          <ul className="divide-y divide-border">
            {categories.map((c) => (
              <li key={c.slug}>
                <Toggle
                  label={c.name}
                  checked={c.active}
                  onChange={(active) =>
                    setCategories(categories.map((x) => (x.slug === c.slug ? { ...x, active } : x)))
                  }
                />
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <input
              aria-label="New category name"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="New category name"
              className={inputClass(false)}
            />
            <button
              type="button"
              onClick={addCategory}
              className="shrink-0 rounded-sm border border-charcoal px-4 text-sm font-semibold"
            >
              Add
            </button>
          </div>
        </Section>
        <Section
          title="Priority levels"
          onSave={() => saveSettings("Priority levels", { priorities })}
        >
          {priorities.map((p, i) => (
            <TextField
              key={p.name}
              id={`priority-${p.name}`}
              label={p.name}
              value={p.description}
              onChange={(e) =>
                setPriorities(
                  priorities.map((x, k) => (k === i ? { ...x, description: e.target.value } : x)),
                )
              }
            />
          ))}
        </Section>
        <Section
          title="Notification preferences"
          onSave={() => saveSettings("Notification preferences", { notifications })}
        >
          {[
            ["citizenSms", "SMS updates to citizens"],
            ["citizenEmail", "Email updates to citizens"],
            ["staffDigest", "Daily digest for staff"],
            ["slaWarnings", "SLA warnings to Department Admins"],
            ["escalationAlerts", "Escalation alerts to senior officials"],
          ].map(([k, l]) => (
            <Toggle
              key={k}
              label={l}
              checked={notifications[k]}
              onChange={(v) => setNotifications({ ...notifications, [k]: v })}
            />
          ))}
        </Section>
        <Section
          title="General preferences"
          onSave={() => saveSettings("General preferences", { general })}
        >
          <SelectField
            id="language"
            label="Default language"
            value={general.language}
            onChange={(language) => setGeneral({ ...general, language })}
            options={[
              ["English", "English"],
              ["Marathi", "Marathi"],
              ["Hindi", "Hindi"],
            ]}
          />
          <SelectField
            id="maxPhotos"
            label="Photos per report"
            value={String(general.maxPhotos)}
            onChange={(v) => setGeneral({ ...general, maxPhotos: Number(v) })}
            options={[
              ["3", "3"],
              ["5", "5"],
              ["8", "8"],
            ]}
          />
          <Toggle
            label="Allow anonymous reports"
            checked={general.allowAnonymous}
            onChange={(allowAnonymous) => setGeneral({ ...general, allowAnonymous })}
          />
          <Toggle
            label="Maintenance notice on public site"
            checked={general.maintenance}
            onChange={(maintenance) => setGeneral({ ...general, maintenance })}
          />
          <p className="text-sm text-muted-foreground">Time zone: {general.timezone}</p>
        </Section>
      </div>
    </>
  );
}
