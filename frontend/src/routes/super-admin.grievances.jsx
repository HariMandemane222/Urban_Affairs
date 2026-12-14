import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { StatusBadge } from "@/components/issues/StatusBadge";
import { DemoNote, Panel, PortalHeading } from "@/components/portal/PortalUI";
import { HistoryList, PriorityBadge, SlaBadge, SlaRemaining } from "@/components/staff/StaffUI";
import { useSuperAdmin } from "@/components/superadmin/SuperAdminContext";
import {
  PAGE_SIZE,
  Pagination,
  SearchField,
  SelectField,
} from "@/components/superadmin/SuperAdminUI";
import { categoryName, formatDateTime, PORTAL_CATEGORIES } from "@/data/citizenPortal";
import { PRIORITIES, personName } from "@/data/staffPortal";
import { MONITORED_GRIEVANCES, SLA_CONDITIONS, ZONES, filterMonitored } from "@/data/superAdmin";

const text = (v, d) => (typeof v === "string" ? v : d);
export const Route = createFileRoute("/super-admin/grievances")({
  validateSearch: (s) => ({
    q: text(s["q"], ""),
    department: text(s["department"], "all"),
    category: text(s["category"], "all"),
    priority: text(s["priority"], "all"),
    status: text(s["status"], "all"),
    zone: text(s["zone"], "all"),
    sla: text(s["sla"], "all"),
    page: Number(s["page"]) || 1,
  }),
  head: () => ({
    meta: [
      { title: "Grievance Monitoring — Super Admin · Urban Affairs" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: GrievanceMonitoring,
});

const STATUSES = [...new Set(MONITORED_GRIEVANCES.map((g) => g.status))];

// Read-only oversight: review, assignment and verification stay with department staff.
function GrievanceMonitoring() {
  const f = Route.useSearch();
  const nav = Route.useNavigate();
  const { departments } = useSuperAdmin();
  const [selectedId, setSelectedId] = useState(null);
  const set = (change) =>
    nav({ to: ".", search: (prev) => ({ ...prev, page: 1, ...change }), replace: true });
  const shown = filterMonitored(MONITORED_GRIEVANCES, f);
  const page = Math.min(f.page, Math.max(1, Math.ceil(shown.length / PAGE_SIZE)));
  const selected = MONITORED_GRIEVANCES.find((g) => g.id === selectedId);
  const deptName = (id) => departments.find((d) => d.id === id)?.name ?? "Not routed";

  return (
    <>
      <PortalHeading eyebrow="Super Admin" title="Grievance Monitoring">
        Platform-wide, read-only view. Approval, assignment and verification remain with each
        department's admin and officers.
      </PortalHeading>
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SearchField
          value={f.q}
          onChange={(q) => set({ q })}
          placeholder="ID, title or citizen ref"
        />
        <SelectField
          id="department"
          label="Department"
          value={f.department}
          onChange={(department) => set({ department })}
          allLabel="All departments"
          options={departments.map((d) => [d.id, d.name])}
        />
        <SelectField
          id="category"
          label="Category"
          value={f.category}
          onChange={(category) => set({ category })}
          allLabel="All categories"
          options={PORTAL_CATEGORIES.map((c) => [c.slug, c.name])}
        />
        <SelectField
          id="priority"
          label="Priority"
          value={f.priority}
          onChange={(priority) => set({ priority })}
          allLabel="All priorities"
          options={PRIORITIES.map((p) => [p, p])}
        />
        <SelectField
          id="status"
          label="Status"
          value={f.status}
          onChange={(status) => set({ status })}
          allLabel="All statuses"
          options={STATUSES.map((s) => [s, s])}
        />
        <SelectField
          id="zone"
          label="Zone"
          value={f.zone}
          onChange={(zone) => set({ zone })}
          allLabel="All zones"
          options={ZONES.map((z) => [z, z])}
        />
        <SelectField
          id="sla"
          label="SLA condition"
          value={f.sla}
          onChange={(sla) => set({ sla })}
          allLabel="Any SLA condition"
          options={Object.entries(SLA_CONDITIONS)}
        />
      </div>
      <Panel>
        {shown.length === 0 ? (
          <p className="px-5 py-10 text-center text-muted-foreground">
            No grievances match these filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[60rem] text-left text-sm">
              <thead className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  {[
                    "Grievance",
                    "Department",
                    "Officer",
                    "Zone",
                    "Priority",
                    "Status",
                    "SLA",
                    "",
                  ].map((h) => (
                    <th key={h} className="px-4 py-3 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((g) => (
                  <tr key={g.id}>
                    <td className="max-w-[18rem] px-4 py-3">
                      <span className="text-xs text-muted-foreground">
                        {g.id} · {g.citizenRef}
                      </span>
                      <br />
                      {g.title}
                    </td>
                    <td className="px-4 py-3">{deptName(g.department)}</td>
                    <td className="px-4 py-3">{personName(g.officerId)}</td>
                    <td className="whitespace-nowrap px-4 py-3">{g.zone}</td>
                    <td className="px-4 py-3">
                      <PriorityBadge priority={g.systemPriority} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={g.status} />
                    </td>
                    <td className="px-4 py-3">
                      <SlaBadge grievance={g} />
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to="/super-admin/grievances/$id"
                        params={{ id: g.id }}
                        className="whitespace-nowrap font-semibold underline underline-offset-4"
                      >
                        View details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} total={shown.length} onPage={(p) => set({ page: p })} />
      </Panel>

      {selected && (
        <Panel
          className="mt-6"
          title={`${selected.id} — ${selected.title}`}
          action={
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="text-sm font-semibold underline"
            >
              Close
            </button>
          }
        >
          <div className="grid gap-6 p-5 lg:grid-cols-2">
            <dl className="divide-y divide-border text-sm">
              {[
                ["Citizen reference", selected.citizenRef],
                ["Category", categoryName(selected.category)],
                ["Location", `${selected.address}, ${selected.locality} · ${selected.zone}`],
                ["Submitted", formatDateTime(selected.submittedOn)],
                ["Department", deptName(selected.department)],
                ["Responsible officer", personName(selected.officerId)],
                ["Field worker", personName(selected.workerId)],
                [
                  "Citizen urgency / system priority",
                  `${selected.urgency || "Not given"} / ${selected.systemPriority}`,
                ],
                [
                  "SLA",
                  <span key="sla">
                    <SlaBadge grievance={selected} /> <SlaRemaining grievance={selected} />
                  </span>,
                ],
                [
                  "Escalation",
                  selected.sla?.escalation
                    ? `To ${selected.sla.escalation.to}: ${selected.sla.escalation.reason}`
                    : "None",
                ],
              ].map(([k, v]) => (
                <div key={k} className="grid gap-1 py-2.5 sm:grid-cols-[11rem_minmax(0,1fr)]">
                  <dt className="eyebrow text-[0.7rem] text-muted-foreground">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <div>
              <h3 className="mb-3 font-sans text-sm font-semibold">
                Assignment and resolution progress
              </h3>
              <HistoryList history={selected.history} />
            </div>
          </div>
        </Panel>
      )}
      <DemoNote className="mt-6">
        Sample grievance records from the Pune West zone. Citizens appear only as anonymised
        reference IDs.
      </DemoNote>
    </>
  );
}
