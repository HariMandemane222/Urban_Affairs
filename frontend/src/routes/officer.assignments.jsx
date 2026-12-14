import { createFileRoute, Link } from "@tanstack/react-router";
import { StatusBadge } from "@/components/issues/StatusBadge";
import { Panel, PortalHeading } from "@/components/portal/PortalUI";
import { useStaffPortal } from "@/components/staff/StaffPortalContext";
import { SlaBadge } from "@/components/staff/StaffUI";
import { ActivityFeed } from "@/components/staff/StaffViews";
import { formatDateTime } from "@/data/citizenPortal";
import { personName } from "@/data/staffPortal";

export const Route = createFileRoute("/officer/assignments")({
  head: () => ({ meta: [{ title: "Assignments — Department Officer · Urban Affairs" }] }),
  component: OfficerAssignments,
});

function OfficerAssignments() {
  const { grievances } = useStaffPortal();
  return (
    <>
      <PortalHeading eyebrow="Department Officer" title="Assignments">
        Your grievances, their field workers and the latest progress. Open a grievance to reassign
        its worker.
      </PortalHeading>
      <div className="space-y-8">
        <Panel>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[50rem] text-left text-sm">
              <thead className="eyebrow border-b border-border text-[0.7rem] text-muted-foreground">
                <tr>
                  {["Grievance", "Field worker", "Area", "Latest update", "Status", "SLA", ""].map(
                    (h) => (
                      <th key={h} className="px-4 py-3 font-semibold">
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {grievances.map((g) => {
                  const latest = g.history[g.history.length - 1];
                  return (
                    <tr key={g.id} className="border-b border-border last:border-0">
                      <td className="px-4 py-3">
                        <span className="font-mono text-xs">{g.id}</span>
                        <br />
                        {g.title}
                      </td>
                      <td className="px-4 py-3">{personName(g.workerId)}</td>
                      <td className="px-4 py-3">{g.locality}</td>
                      <td className="px-4 py-3 text-charcoal/75">
                        {formatDateTime(latest.date)}
                        <br />
                        {latest.note}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <StatusBadge status={g.status} />
                      </td>
                      <td className="px-4 py-3">
                        <SlaBadge grievance={g} />
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          to="/officer/grievances/$id"
                          params={{ id: g.id }}
                          className="font-semibold underline underline-offset-4"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel title="Assignment history">
          <ActivityFeed
            grievances={grievances}
            detailTo="/officer/grievances/$id"
            types={["assigned", "reassigned"]}
            limit={10}
          />
        </Panel>
      </div>
    </>
  );
}
