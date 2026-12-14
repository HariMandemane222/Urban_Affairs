import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/common/Button";
import { DemoNote, Panel } from "@/components/portal/PortalUI";
import { StatGrid, HistoryList } from "@/components/staff/StaffUI";
import { useFieldWorker } from "@/components/fieldworker/FieldWorkerContext";
import { DeadlineBadge } from "@/components/fieldworker/FieldWorkerUI";
import { PriorityBadge } from "@/components/staff/StaffUI";
import { DEMO_NOW } from "@/data/staffPortal";
import { formatDate } from "@/data/issues";
import { deadlineState } from "@/data/fieldWorker";

export const Route = createFileRoute("/field-worker/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Field Worker · Urban Affairs" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: FieldWorkerDashboard,
});

function FieldWorkerDashboard() {
  const { profile, tasks } = useFieldWorker();
  const count = (status) => tasks.filter((t) => t.status === status).length;
  const mine = tasks.filter((t) => !["Reassigned", "Declined"].includes(t.status));
  // Urgent first, then anything overdue or due within 24 hours
  const priority = mine
    .filter(
      (t) =>
        (["Critical", "High"].includes(t.priority) && deadlineState(t) !== "done") ||
        ["overdue", "approaching"].includes(deadlineState(t)),
    )
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
  const inProgress = tasks.find((t) => t.status === "In Progress");
  const activity = tasks
    .flatMap((t) => t.history.map((e) => ({ ...e, note: `${t.id} · ${e.note}` })))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-8);

  return (
    <div className="space-y-8">
      <section className="border-b border-border pb-6">
        <p className="eyebrow text-muted-foreground">
          {formatDate(DEMO_NOW)} · {profile.department}
        </p>
        <h1 className="mt-2 text-4xl">
          Good afternoon, <em className="font-normal">{profile.name.split(" ")[0]}.</em>
        </h1>
        <p className="mt-2 text-charcoal/75">Service area: {profile.area}</p>
      </section>
      <StatGrid
        stats={[
          { label: "Total assigned", value: mine.length },
          { label: "New assignments", value: count("New Assignment"), accent: "border-periwinkle" },
          { label: "Accepted", value: count("Accepted"), accent: "border-sage" },
          { label: "In progress", value: count("In Progress"), accent: "border-rose" },
          {
            label: "Awaiting verification",
            value: count("Submitted for Verification"),
            accent: "border-chartreuse",
          },
          {
            label: "Rework requests",
            value: count("Rework Required"),
            accent: "border-destructive",
          },
          {
            label: "Overdue",
            value: tasks.filter((t) => deadlineState(t) === "overdue").length,
            accent: "border-destructive",
          },
        ]}
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <Button to="/field-worker/tasks">View Assigned Tasks</Button>
        {inProgress ? (
          <Button variant="secondary" to="/field-worker/tasks/$id" params={{ id: inProgress.id }}>
            Update Work Progress
          </Button>
        ) : (
          <Button variant="secondary" to="/field-worker/tasks">
            Update Work Progress
          </Button>
        )}
        {inProgress ? (
          <Button
            variant="secondary"
            to="/field-worker/tasks/$id/submit-resolution"
            params={{ id: inProgress.id }}
          >
            Submit Resolution
          </Button>
        ) : (
          <Button variant="secondary" to="/field-worker/tasks">
            Submit Resolution
          </Button>
        )}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Priority tasks">
          {priority.length === 0 ? (
            <p className="px-5 py-6 text-sm text-muted-foreground">Nothing urgent right now.</p>
          ) : (
            <ul className="divide-y divide-border">
              {priority.map((t) => (
                <li key={t.id}>
                  <Link
                    to="/field-worker/tasks/$id"
                    params={{ id: t.id }}
                    className="block px-5 py-4 hover:bg-sage/15"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="font-semibold text-charcoal">{t.id}</span>
                      <PriorityBadge priority={t.priority} />
                      <span>{t.status}</span>
                    </div>
                    <p className="mt-1 font-semibold">{t.title}</p>
                    <div className="mt-2">
                      <DeadlineBadge task={t} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Recent activity">
          <div className="px-5 py-5">
            <HistoryList history={activity} />
          </div>
        </Panel>
      </div>
      <DemoNote>
        Tasks, deadlines and activity are sample data for Suresh Yadav. Deadlines are measured
        against a fixed demo clock (1 Dec 2026, 2 pm).
      </DemoNote>
    </div>
  );
}
