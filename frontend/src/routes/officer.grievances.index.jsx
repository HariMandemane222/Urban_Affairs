import { createFileRoute } from "@tanstack/react-router";
import { Panel, PortalHeading } from "@/components/portal/PortalUI";
import { useStaffPortal } from "@/components/staff/StaffPortalContext";
import {
  GrievanceFilters,
  StaffGrievanceTable,
  filterGrievances,
  tabCounts,
  validateStaffSearch,
} from "@/components/staff/StaffUI";

const TABS = ["All", "Assigned", "In Progress", "Resolved", "Reopened", "Escalated"];

export const Route = createFileRoute("/officer/grievances/")({
  validateSearch: validateStaffSearch,
  head: () => ({ meta: [{ title: "Assigned Grievances — Department Officer · Urban Affairs" }] }),
  component: GrievanceListPage,
});

function GrievanceListPage() {
  const { grievances } = useStaffPortal();
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  const setFilter = (change) =>
    navigate({ to: ".", search: (prev) => ({ ...prev, ...change }), replace: true });
  const results = filterGrievances(grievances, filters);

  return (
    <>
      <PortalHeading eyebrow="Department Officer" title="Assigned Grievances">
        Grievances assigned to you. Open one to monitor field progress or verify evidence.
      </PortalHeading>
      <GrievanceFilters
        filters={filters}
        setFilter={setFilter}
        tabs={TABS}
        counts={tabCounts(grievances, TABS)}
      />
      <p className="mb-3 text-sm text-muted-foreground">
        {results.length} {results.length === 1 ? "grievance" : "grievances"}
      </p>
      <Panel>
        <StaffGrievanceTable
          grievances={results}
          detailTo="/officer/grievances/$id"
          showSla={true}
        />
      </Panel>
    </>
  );
}
