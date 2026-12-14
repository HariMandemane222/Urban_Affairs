import { createFileRoute, Link } from "@tanstack/react-router";
import { StatusBadge } from "@/components/issues/StatusBadge";
import { DemoNote, Panel, PortalHeading } from "@/components/portal/PortalUI";
import { HistoryList, PriorityBadge, SlaBadge, SlaRemaining } from "@/components/staff/StaffUI";
import { categoryName, formatDateTime } from "@/data/citizenPortal";
import { personName } from "@/data/staffPortal";
import { MONITORED_GRIEVANCES } from "@/data/superAdmin";
import { useSuperAdmin } from "@/components/superadmin/SuperAdminContext";

export const Route = createFileRoute("/super-admin/grievances/$id")({
  head: ({ params }) => ({
    meta: [{ title: `${params.id} — Grievance Monitoring · Urban Affairs` }],
  }),
  component: GrievanceDetails,
});

function GrievanceDetails() {
  const { id } = Route.useParams();
  const { departments } = useSuperAdmin();
  const grievance = MONITORED_GRIEVANCES.find((item) => item.id === id);

  if (!grievance) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <p className="eyebrow text-muted-foreground">{id}</p>
        <h1 className="mt-3 text-4xl">Grievance not found</h1>
        <p className="mt-3 text-charcoal/75">
          This grievance is not available in the monitoring list.
        </p>
        <Link
          to="/super-admin/grievances"
          className="mt-8 inline-block font-semibold underline underline-offset-4"
        >
          Back to grievance monitoring
        </Link>
      </div>
    );
  }

  const department =
    departments.find((item) => item.id === grievance.department)?.name ?? "Not routed";

  return (
    <>
      <Link
        to="/super-admin/grievances"
        className="text-sm text-muted-foreground underline-offset-4 hover:underline"
      >
        ← Grievance monitoring
      </Link>
      <PortalHeading eyebrow="Super Admin · Read-only" title={grievance.title}>
        <span className="font-mono text-sm">{grievance.id}</span> · citizen reference{" "}
        {grievance.citizenRef}
      </PortalHeading>

      <div className="grid gap-8 2xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="space-y-8">
          <Panel title="Grievance details">
            <div className="space-y-5 p-5">
              <p className="leading-relaxed">{grievance.description}</p>
              <dl className="grid gap-x-6 gap-y-4 border-t border-border pt-5 sm:grid-cols-2">
                <Fact label="Category">{categoryName(grievance.category)}</Fact>
                <Fact label="Submitted">{formatDateTime(grievance.submittedOn)}</Fact>
                <Fact label="Location">
                  {grievance.locality}, {grievance.city}
                </Fact>
                <Fact label="Address">{grievance.address}</Fact>
                <Fact label="Citizen urgency">{grievance.urgency || "Not given"}</Fact>
                <Fact label="System priority">
                  <PriorityBadge priority={grievance.systemPriority} />
                </Fact>
              </dl>
            </div>
          </Panel>
          <Panel title="Duplicate check">
            <div className="p-5 text-sm">
              {grievance.duplicateCheck.matches.length === 0 ? (
                <p>No similar open grievances were found nearby.</p>
              ) : (
                <p>{grievance.duplicateCheck.matches.length} similar grievance(s) found.</p>
              )}
              <p className="mt-3 text-muted-foreground">
                Duplicate detection is evaluated by the server during the workflow.
              </p>
            </div>
          </Panel>
        </div>

        <div className="space-y-8">
          <Panel title="Status and assignment">
            <div className="space-y-4 p-5">
              <div className="flex flex-wrap gap-3">
                <StatusBadge status={grievance.status} />
                <SlaBadge grievance={grievance} />
              </div>
              <dl className="grid grid-cols-2 gap-4 text-sm">
                <Fact label="Department">{department}</Fact>
                <Fact label="Officer">{personName(grievance.officerId)}</Fact>
                <Fact label="Field worker">{personName(grievance.workerId)}</Fact>
                <Fact label="SLA remaining">
                  <SlaRemaining grievance={grievance} />
                </Fact>
              </dl>
            </div>
          </Panel>
          <Panel title="Activity history">
            <div className="p-5">
              <HistoryList history={grievance.history} />
            </div>
          </Panel>
        </div>
      </div>
      <DemoNote className="mt-6">
        Read-only oversight view. Operational actions remain with the department admin and officers.
      </DemoNote>
    </>
  );
}

function Fact({ label, children }) {
  return (
    <div>
      <dt className="eyebrow text-[0.7rem] text-muted-foreground">{label}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}
