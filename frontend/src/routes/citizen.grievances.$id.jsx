import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/common/Button";
import { StatusBadge } from "@/components/issues/StatusBadge";
import { useCitizenPortal } from "@/components/portal/CitizenPortalContext";
import { Panel } from "@/components/portal/PortalUI";
import { WorkflowTimeline } from "@/components/portal/WorkflowTimeline";
import {
  FeedbackForm,
  ResolutionEvidence,
  ResolutionReview,
} from "@/components/portal/ResolutionReview";
import { categoryName, formatDateTime } from "@/data/citizenPortal";

export const Route = createFileRoute("/citizen/grievances/$id")({
  head: ({ params }) => ({ meta: [{ title: `${params.id} — Citizen portal · Urban Affairs` }] }),
  component: GrievanceDetailPage,
});

function GrievanceDetailPage() {
  const { id } = Route.useParams();
  const { getGrievance } = useCitizenPortal();
  const grievance = getGrievance(id);

  if (!grievance) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <p className="eyebrow text-muted-foreground">{id}</p>
        <h1 className="mt-3 text-4xl">Grievance not found</h1>
        <p className="mt-3 text-charcoal/75">
          There's no grievance with this reference in your account.
        </p>
        <Button to="/citizen/grievances" className="mt-8">
          Back to My Grievances
        </Button>
      </div>
    );
  }

  const g = grievance;
  const closedByCitizen =
    g.status === "Resolved" && g.timeline.some((e) => e.stage === "citizen_verification");

  return (
    <div className="space-y-8">
      <div>
        <Link
          to="/citizen/grievances"
          className="text-sm text-muted-foreground hover:text-charcoal"
        >
          ← My Grievances
        </Link>
        <div className="mt-4 flex flex-col gap-3 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="font-mono text-sm text-muted-foreground">{g.id}</p>
            <h1 className="mt-1 text-3xl sm:text-4xl">{g.title}</h1>
          </div>
          <StatusBadge
            status={g.status}
            className="shrink-0 rounded-sm border border-border bg-card px-3 py-2"
          />
        </div>
      </div>

      {g.status === "Awaiting Verification" && g.resolution && <ResolutionReview grievance={g} />}
      {closedByCitizen && <FeedbackForm grievance={g} />}
      {g.status === "Rejected" && (
        <div className="border-l-4 border-destructive bg-rose/40 p-5">
          <p className="eyebrow">Submission rejected</p>
          <p className="mt-2">{g.rejectionReason}</p>
        </div>
      )}
      {g.status === "Reopened" && (
        <div className="border-l-4 border-charcoal bg-rose/40 p-5">
          <p className="eyebrow">Reopened</p>
          <p className="mt-2">
            This grievance has been sent back to the {g.department} department for further work.
          </p>
        </div>
      )}
      {g.status === "Linked" && (
        <div className="border-l-4 border-charcoal bg-periwinkle/40 p-5">
          <p className="eyebrow">Linked as supporting evidence</p>
          <p className="mt-2">
            Your report is attached to grievance {g.linkedTo}. Your photos and description are kept
            and will be visible to the officer handling it.
          </p>
        </div>
      )}

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="space-y-8">
          <Panel title="Grievance details">
            <div className="space-y-5 p-5">
              <p className="text-[1.02rem] leading-relaxed">{g.description}</p>
              <dl className="grid gap-x-6 gap-y-4 border-t border-border pt-5 sm:grid-cols-2">
                <Fact label="Category">{categoryName(g.category)}</Fact>
                <Fact label="Submitted">{formatDateTime(g.submittedOn)}</Fact>
                <Fact label="Location">
                  {g.locality}, {g.city}
                </Fact>
                <Fact label="Address">{g.address}</Fact>
                <Fact label="Assigned department">{g.department}</Fact>
                {g.coordinates && <Fact label="Coordinates">{g.coordinates}</Fact>}
              </dl>
            </div>
          </Panel>
          <Panel title="Submitted photographs">
            {g.images.length ? (
              <div className="grid gap-4 p-5 sm:grid-cols-2">
                {g.images.map((src) => (
                  <img
                    key={src}
                    src={src}
                    alt={`Photograph for ${g.title}`}
                    className="aspect-[4/3] w-full rounded-sm object-cover"
                  />
                ))}
              </div>
            ) : (
              <p className="p-5 text-muted-foreground">No photographs were submitted.</p>
            )}
          </Panel>
          {g.resolution && g.status !== "Awaiting Verification" && (
            <Panel title="Resolution evidence">
              <div className="p-5">
                <ResolutionEvidence resolution={g.resolution} />
              </div>
            </Panel>
          )}
        </div>
        <Panel title="Tracking timeline" className="self-start">
          <div className="p-5">
            <WorkflowTimeline grievance={g} />
          </div>
        </Panel>
      </div>
    </div>
  );
}

function Fact({ label, children }) {
  return (
    <div>
      <dt className="eyebrow text-muted-foreground">{label}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}
