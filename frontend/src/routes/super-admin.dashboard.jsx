import { createFileRoute, Link } from "@tanstack/react-router";
import { useAuth } from "@/auth/AuthContext";
import { DemoNote, Panel } from "@/components/portal/PortalUI";
import { BarList, HistoryList } from "@/components/staff/StaffUI";
import { useSuperAdmin } from "@/components/superadmin/SuperAdminContext";
import { FigureGrid, TrendChart } from "@/components/superadmin/SuperAdminUI";
import {
  AUDIT_TYPES,
  CATEGORY_DISTRIBUTION,
  DEPARTMENT_PERFORMANCE,
  MONTHLY,
  PLATFORM_TOTALS,
  SYSTEM_ALERTS,
} from "@/data/superAdmin";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/super-admin/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Super Admin · Urban Affairs" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SuperAdminDashboard,
});

const ALERT_STYLES = {
  critical: "border-destructive bg-rose/40",
  warning: "border-chartreuse bg-chartreuse/25",
  info: "border-periwinkle bg-periwinkle/30",
};

function SuperAdminDashboard() {
  const { user } = useAuth();
  const { users, departments, audit } = useSuperAdmin();
  const received = MONTHLY.reduce((s, m) => s + m.received, 0);
  const resolved = MONTHLY.reduce((s, m) => s + m.resolved, 0);
  const staff = users.filter((x) =>
    ["department_admin", "officer", "field_worker"].includes(x.role),
  ).length;
  const deptName = (id) => departments.find((d) => d.id === id)?.name ?? id;

  return (
    <div className="space-y-8">
      <section className="border-b border-border pb-6">
        <p className="eyebrow text-muted-foreground">
          Super Admin · Pune Municipal Corporation · all departments
        </p>
        <h1 className="mt-2 text-4xl">
          Platform overview, <em className="font-normal">{user.name.split(" ")[0]}.</em>
        </h1>
        <p className="mt-2 text-charcoal/75">
          Figures cover January–November 2026 across every zone and department.
        </p>
      </section>
      <FigureGrid
        stats={[
          { label: "Registered citizens", value: PLATFORM_TOTALS.citizens.toLocaleString("en-IN") },
          {
            label: "Departments",
            value: departments.filter((d) => d.active).length,
            accent: "border-periwinkle",
          },
          {
            label: "Administrative staff",
            value: `${PLATFORM_TOTALS.staff}`,
            accent: "border-sage",
          },
          {
            label: "Total grievances",
            value: received.toLocaleString("en-IN"),
            accent: "border-charcoal",
          },
          { label: "Resolved", value: resolved.toLocaleString("en-IN"), accent: "border-sage" },
          {
            label: "Pending",
            value: (received - resolved).toLocaleString("en-IN"),
            accent: "border-chartreuse",
          },
          { label: "Overdue", value: "212", accent: "border-destructive" },
          {
            label: "Resolution rate",
            value: `${Math.round((resolved / received) * 100)}%`,
            accent: "border-periwinkle",
          },
        ]}
      />
      <p className="-mt-5 text-xs text-muted-foreground">
        {staff} staff accounts are listed in this demo; the staff total above is the illustrative
        platform figure.
      </p>

      <Panel title="System alerts">
        <ul className="space-y-2 p-5">
          {SYSTEM_ALERTS.map((a) => (
            <li
              key={a.id}
              className={cn(
                "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-l-4 px-4 py-3 text-sm",
                ALERT_STYLES[a.level],
              )}
            >
              <span className="min-w-0">
                <strong className="eyebrow mr-2 text-[0.7rem]">{a.level}</strong>
                {a.message}
              </span>
              <Link to={a.to} className="shrink-0 font-semibold underline underline-offset-4">
                Review
              </Link>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="Grievance trends, 2026">
        <TrendChart
          data={MONTHLY}
          xKey="month"
          lines={[
            { key: "received", name: "Received", color: "var(--charcoal)" },
            { key: "resolved", name: "Resolved", color: "var(--muted-foreground)" },
          ]}
        />
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Department performance (SLA compliance %)">
          <div className="p-5">
            <BarList
              rows={DEPARTMENT_PERFORMANCE.map((d) => ({ label: deptName(d.id), value: d.sla }))}
            />
          </div>
        </Panel>
        <Panel title="Grievances by category">
          <div className="p-5">
            <BarList color="bg-periwinkle" rows={CATEGORY_DISTRIBUTION} />
          </div>
        </Panel>
        <Panel title="SLA compliance overview">
          <div className="grid grid-cols-3 gap-px bg-border text-center">
            {[
              ["Within SLA", "81%", "border-sage"],
              ["Breached", "15%", "border-destructive"],
              ["Escalated", "4%", "border-charcoal"],
            ].map(([l, v, c]) => (
              <div key={l} className={cn("border-t-4 bg-card p-5", c)}>
                <p className="font-serif text-3xl">{v}</p>
                <p className="mt-1 text-xs text-muted-foreground">{l}</p>
              </div>
            ))}
          </div>
          <TrendChart
            data={MONTHLY}
            xKey="month"
            unit="%"
            lines={[{ key: "sla", name: "SLA compliance", color: "var(--charcoal)" }]}
          />
        </Panel>
        <Panel
          title="Recent platform activity"
          action={
            <Link
              to="/super-admin/audit-logs"
              className="text-sm font-semibold underline underline-offset-4"
            >
              Audit logs
            </Link>
          }
        >
          <div className="p-5">
            <HistoryList
              history={[...audit.slice(0, 7)].reverse().map((l) => ({
                date: l.date,
                actor: `${l.actor} · ${AUDIT_TYPES[l.type]}`,
                type: l.type,
                note: `${l.target}: ${l.note}`,
              }))}
            />
          </div>
        </Panel>
      </div>
      <DemoNote>
        Platform totals and trends are illustrative sample figures, not live data.
      </DemoNote>
    </div>
  );
}
