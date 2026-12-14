import { createFileRoute } from "@tanstack/react-router";
import { Panel, PortalHeading } from "@/components/portal/PortalUI";
import { useFieldWorker } from "@/components/fieldworker/FieldWorkerContext";
import { TaskList } from "@/components/fieldworker/FieldWorkerUI";
import { TaskFilters } from "@/components/fieldworker/TaskFilters";
import { TASK_STATUSES, TASK_TABS, filterTasks, validateTaskSearch } from "@/data/fieldWorker";

export const Route = createFileRoute("/field-worker/tasks/")({
  validateSearch: validateTaskSearch,
  head: () => ({
    meta: [
      { title: "Assigned Tasks — Field Worker · Urban Affairs" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AssignedTasks,
});

function AssignedTasks() {
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  const { tasks } = useFieldWorker();
  const setFilter = (change) =>
    navigate({ to: ".", search: (prev) => ({ ...prev, ...change }), replace: true });
  const tab = TASK_TABS.find((t) => t.label === filters.tab) ?? TASK_TABS[0];
  const counts = Object.fromEntries(
    TASK_TABS.map((t) => [
      t.label,
      filterTasks(tasks, { ...validateTaskSearch({}) }, t.statuses).length,
    ]),
  );
  const shown = filterTasks(tasks, filters, tab.statuses);

  return (
    <>
      <PortalHeading eyebrow="Field Worker" title="Assigned Tasks">
        Only tasks assigned to you are listed. Open a task to accept it, record progress or submit
        evidence.
      </PortalHeading>
      <TaskFilters
        filters={filters}
        setFilter={setFilter}
        tabs={TASK_TABS.map((t) => t.label)}
        counts={counts}
        statuses={TASK_STATUSES}
        fields={["category", "priority", "status", "sort"]}
      />
      <Panel>
        <TaskList tasks={shown} />
      </Panel>
    </>
  );
}
