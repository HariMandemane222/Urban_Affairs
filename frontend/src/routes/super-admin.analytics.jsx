import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { DemoNote, Panel, PortalHeading } from "@/components/portal/PortalUI";
import { BarList, StatGrid } from "@/components/staff/StaffUI";
import { useSuperAdmin } from "@/components/superadmin/SuperAdminContext";
import { SelectField, TrendChart } from "@/components/superadmin/SuperAdminUI";
import {
  CATEGORY_DISTRIBUTION,
  DEPARTMENT_PERFORMANCE,
  MONTHLY,
  YEARLY,
  ZONE_DISTRIBUTION,
} from "@/data/superAdmin";

export const Route = createFileRoute("/super-admin/analytics")({
  head: () => ({
    meta: [
      { title: "Analytics — Super Admin · Urban Affairs" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Analytics,
});

const MONTHS = MONTHLY.map((m) => [m.month, `${m.month} 2026`]);

function Analytics() {
  const { departments, analytics, apiError } = useSuperAdmin();
  const [from, setFrom] = useState("Jan");
  const [to, setTo] = useState("Nov");
  const i = MONTHLY.findIndex((m) => m.month === from);
  const j = MONTHLY.findIndex((m) => m.month === to);
  const liveMonthly = analytics?.monthly;
  const fallback = import.meta.env.DEV ? MONTHLY : [];
  const source = liveMonthly || fallback;
  const range = source.slice(Math.min(i, j), Math.max(i, j) + 1);
  const received = range.reduce((s, m) => s + m.received, 0);
  const resolved = range.reduce((s, m) => s + m.resolved, 0);
  const avg = (key) => (range.reduce((s, m) => s + m[key], 0) / range.length).toFixed(1);
  const deptName = (id) =>
    departments.find((d) => String(d.backendId ?? d.id) === String(id))?.name ?? id;
  const departmentPerformance =
    analytics?.departmentPerformance || (import.meta.env.DEV ? DEPARTMENT_PERFORMANCE : []);
  const categoryDistribution =
    analytics?.categoryDistribution || (import.meta.env.DEV ? CATEGORY_DISTRIBUTION : []);
  const zoneDistribution =
    analytics?.zoneDistribution || (import.meta.env.DEV ? ZONE_DISTRIBUTION : []);

  return (
    <>
      <PortalHeading eyebrow="Super Admin" title="Analytics and Reports">
        Platform-wide performance across departments, categories and zones.
      </PortalHeading>
      {apiError && (
        <p className="mb-6 rounded border border-rose-300 bg-rose-50 p-4 text-sm">{apiError}</p>
      )}
      {!analytics && !import.meta.env.DEV && !apiError && (
        <p className="mb-6 rounded border border-border p-4 text-sm">Loading live analytics…</p>
      )}
      <div className="mb-6 grid max-w-md grid-cols-2 gap-3">
        <SelectField id="from" label="From" value={from} onChange={setFrom} options={MONTHS} />
        <SelectField id="to" label="To" value={to} onChange={setTo} options={MONTHS} />
      </div>
      <div className="space-y-6">
        <StatGrid
          stats={[
            { label: "Received", value: received.toLocaleString("en-IN") },
            { label: "Resolved", value: resolved.toLocaleString("en-IN"), accent: "border-sage" },
            {
              label: "Resolution rate",
              value: `${Math.round((resolved / received) * 100)}%`,
              accent: "border-periwinkle",
            },
            { label: "Avg. resolution", value: `${avg("avgDays")} d`, accent: "border-chartreuse" },
            { label: "Avg. SLA compliance", value: `${avg("sla")}%`, accent: "border-rose" },
          ]}
        />
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Resolution time trend (days)">
            <TrendChart
              data={range}
              xKey="month"
              lines={[
                { key: "avgDays", name: "Average days to resolve", color: "var(--charcoal)" },
              ]}
            />
          </Panel>
          <Panel title="SLA compliance trend (%)">
            <TrendChart
              data={range}
              xKey="month"
              unit="%"
              lines={[{ key: "sla", name: "SLA compliance", color: "var(--charcoal)" }]}
            />
          </Panel>
        </div>
        <Panel title="Department performance comparison">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  {["Department", "Received", "Resolved", "Rate", "Avg. days", "SLA"].map((h) => (
                    <th key={h} className="px-4 py-3 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {departmentPerformance.map((d) => (
                  <tr key={d.id}>
                    <td className="px-4 py-3 font-semibold">{deptName(d.id)}</td>
                    <td className="px-4 py-3">{d.received.toLocaleString("en-IN")}</td>
                    <td className="px-4 py-3">{d.resolved.toLocaleString("en-IN")}</td>
                    <td className="px-4 py-3">{Math.round((d.resolved / d.received) * 100)}%</td>
                    <td className="px-4 py-3">{d.avgDays}</td>
                    <td className="px-4 py-3">{d.sla}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Grievances by category (2026)">
            <div className="p-5">
              <BarList color="bg-periwinkle" rows={categoryDistribution} />
            </div>
          </Panel>
          <Panel title="Grievances by zone (2026)">
            <div className="p-5">
              <BarList color="bg-rose" rows={zoneDistribution} />
            </div>
          </Panel>
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Monthly summary">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  {["Month", "Received", "Resolved", "SLA"].map((h) => (
                    <th key={h} className="px-4 py-2 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {range.map((m) => (
                  <tr key={m.month}>
                    <td className="px-4 py-2">{m.month} 2026</td>
                    <td className="px-4 py-2">{m.received}</td>
                    <td className="px-4 py-2">{m.resolved}</td>
                    <td className="px-4 py-2">{m.sla}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
          <Panel title="Yearly summary">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  {["Year", "Received", "Resolved", "Avg. days", "SLA"].map((h) => (
                    <th key={h} className="px-4 py-2 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {YEARLY.map((y) => (
                  <tr key={y.year}>
                    <td className="px-4 py-2">{y.year}</td>
                    <td className="px-4 py-2">{y.received.toLocaleString("en-IN")}</td>
                    <td className="px-4 py-2">{y.resolved.toLocaleString("en-IN")}</td>
                    <td className="px-4 py-2">{y.avgDays}</td>
                    <td className="px-4 py-2">{y.sla}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </div>
        <DemoNote>
          {analytics
            ? `Live database analytics for ${analytics.year}.`
            : "Illustrative sample data is shown only in development mode."}
        </DemoNote>
      </div>
    </>
  );
}
