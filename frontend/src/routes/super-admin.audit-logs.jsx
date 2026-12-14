import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { inputClass } from "@/components/forms/TextField";
import { DemoNote, Panel, PortalHeading } from "@/components/portal/PortalUI";
import { useSuperAdmin } from "@/components/superadmin/SuperAdminContext";
import { PAGE_SIZE, Pagination, SelectField } from "@/components/superadmin/SuperAdminUI";
import { formatDateTime } from "@/data/citizenPortal";
import { AUDIT_TYPES } from "@/data/superAdmin";

export const Route = createFileRoute("/super-admin/audit-logs")({
  head: () => ({
    meta: [
      { title: "Audit Logs — Super Admin · Urban Affairs" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuditLogs,
});

function AuditLogs() {
  const { audit } = useSuperAdmin();
  const [f, setF] = useState({ type: "all", actor: "all", from: "", to: "" });
  const [page, setPage] = useState(1);
  const set = (change) => {
    setF({ ...f, ...change });
    setPage(1);
  };
  const actors = [...new Set(audit.map((l) => l.actor))];
  const shown = audit
    .filter(
      (l) => (f.type === "all" || l.type === f.type) && (f.actor === "all" || l.actor === f.actor),
    )
    .filter(
      (l) => (!f.from || l.date.slice(0, 10) >= f.from) && (!f.to || l.date.slice(0, 10) <= f.to),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const date = (key, label) => (
    <div>
      <label htmlFor={key} className="eyebrow mb-1 block text-[0.7rem] text-muted-foreground">
        {label}
      </label>
      <input
        id={key}
        type="date"
        value={f[key]}
        onChange={(e) => set({ [key]: e.target.value })}
        className={inputClass(false)}
      />
    </div>
  );

  return (
    <>
      <PortalHeading eyebrow="Super Admin" title="Audit Logs">
        A chronological record of important platform activity, newest first.
      </PortalHeading>
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SelectField
          id="type"
          label="Activity type"
          value={f.type}
          onChange={(type) => set({ type })}
          allLabel="All activity"
          options={Object.entries(AUDIT_TYPES)}
        />
        <SelectField
          id="actor"
          label="User"
          value={f.actor}
          onChange={(actor) => set({ actor })}
          allLabel="All users"
          options={actors.map((a) => [a, a])}
        />
        {date("from", "From")}
        {date("to", "To")}
      </div>
      <Panel>
        {shown.length === 0 ? (
          <p className="px-5 py-10 text-center text-muted-foreground">
            No activity matches these filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] text-left text-sm">
              <thead className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  {["When", "User", "Activity", "Record", "Details"].map((h) => (
                    <th key={h} className="px-4 py-3 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((l) => (
                  <tr key={l.id} className="align-top">
                    <td className="whitespace-nowrap px-4 py-3">{formatDateTime(l.date)}</td>
                    <td className="px-4 py-3">{l.actor}</td>
                    <td className="px-4 py-3">{AUDIT_TYPES[l.type]}</td>
                    <td className="px-4 py-3 font-semibold">{l.target}</td>
                    <td className="px-4 py-3">{l.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} total={shown.length} onPage={setPage} />
      </Panel>
      <DemoNote className="mt-6">
        Sample records plus changes made in this session. A tamper-proof audit trail will be kept by
        the backend.
      </DemoNote>
    </>
  );
}
