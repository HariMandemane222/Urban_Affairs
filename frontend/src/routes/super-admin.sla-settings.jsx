import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { DemoNote, Panel, PortalHeading } from "@/components/portal/PortalUI";
import { inputClass } from "@/components/forms/TextField";
import { useSuperAdmin } from "@/components/superadmin/SuperAdminContext";
import { SelectField } from "@/components/superadmin/SuperAdminUI";

export const Route = createFileRoute("/super-admin/sla-settings")({
  head: () => ({
    meta: [
      { title: "SLA Settings — Super Admin · Urban Affairs" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SlaSettings,
});

function SlaSettings() {
  const { slaRules, escalation, saveSla } = useSuperAdmin();
  const [rules, setRules] = useState(slaRules);
  const [esc, setEsc] = useState(escalation);
  const [category, setCategory] = useState("all");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const categories = [...new Map(rules.map((r) => [r.category, r.label]))];
  const invalid = rules.some(
    (r) =>
      !(r.responseHours > 0) || !(r.resolutionHours > 0) || r.responseHours > r.resolutionHours,
  );
  const dirty =
    JSON.stringify(rules) !== JSON.stringify(slaRules) ||
    JSON.stringify(esc) !== JSON.stringify(escalation);

  const setRule = (id, key, value) => {
    setMessage("");
    setRules(rules.map((r) => (r.id === id ? { ...r, [key]: Number(value) } : r)));
  };
  const num = (key, label, suffix) => (
    <div>
      <label htmlFor={key} className="eyebrow mb-1 block text-[0.7rem] text-muted-foreground">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          id={key}
          type="number"
          min="1"
          value={esc[key]}
          onChange={(e) => {
            setMessage("");
            setEsc({ ...esc, [key]: Number(e.target.value) });
          }}
          className={inputClass(false)}
        />
        <span className="text-sm text-muted-foreground">{suffix}</span>
      </div>
    </div>
  );

  return (
    <>
      <PortalHeading eyebrow="Super Admin" title="SLA Configuration">
        Response and resolution targets by category and priority, plus escalation thresholds.
      </PortalHeading>
      <DemoNote className="mb-6">
        SLA targets and escalation thresholds are saved to the configured database. Saving these
        settings does not itself run background monitoring or automatically escalate grievances.
      </DemoNote>
      <div className="space-y-6">
        <Panel title="Escalation thresholds">
          <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
            {num("warnAtPercent", "Warn staff at", "% of target")}
            {num("level1AtPercent", "Level 1 escalation at", "% of target")}
            {num("level2AfterHours", "Level 2 escalation after", "h beyond Level 1")}
            <SelectField
              id="level1To"
              label="Level 1 escalates to"
              value={esc.level1To}
              onChange={(v) => setEsc({ ...esc, level1To: v })}
              options={[
                ["Department Admin", "Department Admin"],
                ["Head of Department", "Head of Department"],
              ]}
            />
            <SelectField
              id="level2To"
              label="Level 2 escalates to"
              value={esc.level2To}
              onChange={(v) => setEsc({ ...esc, level2To: v })}
              options={[
                ["Deputy Municipal Commissioner", "Deputy Municipal Commissioner"],
                ["Additional Commissioner", "Additional Commissioner"],
              ]}
            />
          </div>
        </Panel>
        <Panel
          title="Resolution targets"
          action={
            <div className="w-56">
              <SelectField
                id="sla-category"
                label="Category"
                value={category}
                onChange={setCategory}
                allLabel="All categories"
                options={categories}
              />
            </div>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  {["Category", "Priority", "First response (h)", "Resolution (h)"].map((h) => (
                    <th key={h} className="px-4 py-3 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rules
                  .filter((r) => category === "all" || r.category === category)
                  .map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-2">{r.label}</td>
                      <td className="px-4 py-2">{r.priority}</td>
                      <td className="px-4 py-2">
                        <input
                          aria-label={`${r.label} ${r.priority} response hours`}
                          type="number"
                          min="1"
                          value={r.responseHours}
                          onChange={(e) => setRule(r.id, "responseHours", e.target.value)}
                          className={`${inputClass(r.responseHours > r.resolutionHours)} max-w-28 py-2`}
                        />
                      </td>
                      <td className="px-4 py-2">
                        <input
                          aria-label={`${r.label} ${r.priority} resolution hours`}
                          type="number"
                          min="1"
                          value={r.resolutionHours}
                          onChange={(e) => setRule(r.id, "resolutionHours", e.target.value)}
                          className={`${inputClass(false)} max-w-28 py-2`}
                        />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Panel>
        {invalid && (
          <p className="text-sm text-destructive" role="alert">
            Every target must be a positive number, and first response can't exceed resolution time.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            disabled={invalid || !dirty || saving}
            onClick={async () => {
              setSaving(true);
              setMessage("");
              try {
                await saveSla(rules, esc);
                setMessage("SLA settings saved successfully.");
              } catch (error) {
                setMessage(error?.message || "SLA settings could not be saved. Please try again.");
              } finally {
                setSaving(false);
              }
            }}
            className="rounded-sm bg-charcoal px-6 py-3 text-sm font-semibold text-ivory disabled:opacity-40"
          >
            {saving ? "Saving…" : "Save SLA settings"}
          </button>
          <button
            type="button"
            disabled={!dirty}
            onClick={() => {
              setRules(slaRules);
              setEsc(escalation);
            }}
            className="rounded-sm border border-charcoal px-6 py-3 text-sm font-semibold disabled:opacity-40"
          >
            Discard changes
          </button>
          {message && (
            <p
              role="status"
              className={`text-sm ${message.includes("could not") ? "text-destructive" : ""}`}
            >
              {message}
            </p>
          )}
        </div>
      </div>
    </>
  );
}
