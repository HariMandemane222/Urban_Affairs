import { createFileRoute, Link } from "@tanstack/react-router";
import { FileText, PlusSquare, Search } from "lucide-react";
import { Button } from "@/components/common/Button";
import { useAuth } from "@/auth/AuthContext";
import { useCitizenPortal } from "@/components/portal/CitizenPortalContext";
import { GrievanceTable, Panel } from "@/components/portal/PortalUI";
import { NotificationItem } from "@/components/portal/NotificationItem";
import { STATUS_TAB_OF, formatDateTime, stageLabel } from "@/data/citizenPortal";

export const Route = createFileRoute("/citizen/dashboard")({
  head: () => ({ meta: [{ title: "Overview — Citizen portal · Urban Affairs" }] }),
  component: CitizenDashboard,
});

function CitizenDashboard() {
  const { user } = useAuth();
  const { grievances, notifications } = useCitizenPortal();

  const countIn = (tab) => grievances.filter((g) => STATUS_TAB_OF[g.status] === tab).length;
  const stats = [
    { label: "Total submitted", value: grievances.length, accent: "border-charcoal" },
    {
      label: "Pending",
      value: countIn("Pending") + countIn("Reopened"),
      accent: "border-chartreuse",
    },
    { label: "In progress", value: countIn("In Progress"), accent: "border-periwinkle" },
    { label: "Resolved", value: countIn("Resolved"), accent: "border-sage" },
  ];

  // Latest timeline entries across all grievances, newest first
  const activity = grievances
    .flatMap((g) => g.timeline.map((entry) => ({ ...entry, grievance: g })))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6);
  const important = notifications.filter((n) => !n.read).slice(0, 4);

  return (
    <div className="space-y-8">
      <section className="flex flex-col gap-6 border-b border-border pb-8 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow text-muted-foreground">Citizen portal · Overview</p>
          <h1 className="mt-2 text-4xl sm:text-5xl">
            Welcome back, <em className="font-normal">{user.name.split(" ")[0]}.</em>
          </h1>
          <p className="mt-3 max-w-xl text-charcoal/75">
            Follow your grievances from submission to closure, respond to verification requests and
            report anything new in your neighbourhood.
          </p>
        </div>
        <Button to="/citizen/report" className="shrink-0">
          <PlusSquare className="h-4 w-4" /> Report an Issue
        </Button>
      </section>

      <section
        className="grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-border bg-border lg:grid-cols-4"
        aria-label="Statistics"
      >
        {stats.map((stat) => (
          <div key={stat.label} className={`border-t-4 bg-card p-5 ${stat.accent}`}>
            <p className="eyebrow text-muted-foreground">{stat.label}</p>
            <p className="mt-2 font-serif text-4xl">{stat.value}</p>
          </div>
        ))}
      </section>

      <Panel title="Quick actions">
        <div className="grid divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0">
          {[
            {
              label: "Report a Grievance",
              text: "File a new issue with photos and location.",
              to: "/citizen/report",
              icon: PlusSquare,
            },
            {
              label: "My Grievances",
              text: "Search and filter everything you've reported.",
              to: "/citizen/grievances",
              icon: FileText,
            },
            {
              label: "Track a Grievance",
              text: "Find a grievance by its reference ID.",
              to: "/citizen/grievances",
              icon: Search,
            },
          ].map(({ label, text, to, icon: Icon }) => (
            <Link
              key={label}
              to={to}
              className="flex items-start gap-4 px-5 py-4 transition-colors hover:bg-sage/30"
            >
              <Icon className="mt-0.5 h-5 w-5 shrink-0" />
              <span className="min-w-0">
                <span className="block font-semibold">{label}</span>
                <span className="block text-sm text-charcoal/70">{text}</span>
              </span>
            </Link>
          ))}
        </div>
      </Panel>
      <Panel
        title="Recent grievances"
        action={
          <Link
            to="/citizen/grievances"
            className="text-sm font-semibold underline underline-offset-4"
          >
            View all
          </Link>
        }
      >
        <GrievanceTable grievances={grievances.slice(0, 5)} />
      </Panel>

      <div className="grid gap-8 lg:grid-cols-2">
        <Panel title="Recent activity">
          <ol className="px-5 py-2">
            {activity.map((entry, index) => (
              <li key={index} className="relative border-l border-border py-3 pl-5">
                <span className="absolute -left-[5px] top-4 h-2.5 w-2.5 rotate-45 bg-charcoal" />
                <p className="text-xs text-muted-foreground">{formatDateTime(entry.date)}</p>
                <p className="mt-0.5 text-sm font-semibold">{stageLabel(entry.stage)}</p>
                <Link
                  to="/citizen/grievances/$id"
                  params={{ id: entry.grievance.id }}
                  className="text-sm text-charcoal/75 hover:underline"
                >
                  {entry.grievance.id} · {entry.grievance.title}
                </Link>
              </li>
            ))}
          </ol>
        </Panel>
        <Panel
          title="Notifications"
          action={
            <Link
              to="/citizen/notifications"
              className="text-sm font-semibold underline underline-offset-4"
            >
              All notifications
            </Link>
          }
        >
          {important.length === 0 ? (
            <p className="px-5 py-8 text-center text-muted-foreground">You're all caught up.</p>
          ) : (
            <ul className="divide-y divide-border">
              {important.map((n) => (
                <NotificationItem key={n.id} notification={n} compact />
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
