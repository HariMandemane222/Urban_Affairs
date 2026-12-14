import { createFileRoute } from "@tanstack/react-router";
import { DemoNote, Panel, PortalHeading } from "@/components/portal/PortalUI";
import { StatGrid } from "@/components/staff/StaffUI";
import { useFieldWorker } from "@/components/fieldworker/FieldWorkerContext";
import { TaskList } from "@/components/fieldworker/FieldWorkerUI";
import { TaskFilters } from "@/components/fieldworker/TaskFilters";
import { filterTasks, validateTaskSearch, workerStats } from "@/data/fieldWorker";

// Finished or handed-back work. "Rework requests" lists every task that has ever had one.
const HISTORY_STATUSES = [
  "Verified",
  "Submitted for Verification",
  "Rework Required",
  "Reassigned",
  "Declined",
];

export const Route = createFileRoute("/field-worker/history")({
  validateSearch: validateTaskSearch,
  head: () => ({
    meta: [
      { title: "Work History — Field Worker · Urban Affairs" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: WorkHistory,
});

function WorkHistory() {
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  const { tasks } = useFieldWorker();
  const setFilter = (change) =>
    navigate({ to: ".", search: (prev) => ({ ...prev, ...change }), replace: true });
  const stats = workerStats(tasks);
  const past = tasks.filter(
    (t) => HISTORY_STATUSES.includes(t.status) || t.submissions.some((s) => s.outcome === "rework"),
  );
  const shown = filterTasks(past, { ...filters, sort: "newest" });

  return (
    <>
      <PortalHeading eyebrow="Field Worker" title="Work History">
        Completed, verified and returned work, with your basic performance figures.
      </PortalHeading>
      <div className="space-y-6">
        <StatGrid
          stats={[
            { label: "Tasks completed", value: stats.completed },
            {
              label: "Avg. completion",
              value: stats.avgDays === "—" ? "—" : `${stats.avgDays} d`,
              accent: "border-periwinkle",
            },
            { label: "Verified by officer", value: stats.verified, accent: "border-sage" },
            { label: "Rework requests", value: stats.rework, accent: "border-rose" },
          ]}
        />
        <TaskFilters
          filters={filters}
          setFilter={setFilter}
          statuses={HISTORY_STATUSES}
          fields={["status", "from", "to"]}
        />
        <Panel>
          <TaskList tasks={shown} empty="No past work matches these filters." />
        </Panel>
        <DemoNote>
          Sample records for Suresh Yadav. Average completion is measured from assignment to the
          final submission of verified tasks.
        </DemoNote>
      </div>
    </>
  );
}
