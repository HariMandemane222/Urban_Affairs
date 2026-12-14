import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@/auth/AuthContext";
import { Panel } from "@/components/portal/PortalUI";
import { useStaffPortal } from "@/components/staff/StaffPortalContext";
import { SlaBadge, StatGrid } from "@/components/staff/StaffUI";
import { ActivityFeed, GrievanceMiniList } from "@/components/staff/StaffViews";
import { departmentName, personName, slaState } from "@/data/staffPortal";

export const Route = createFileRoute("/officer/dashboard")({
  head: () => ({ meta: [{ title: "Overview — Department Officer · Urban Affairs" }] }),
  component: OfficerDashboard,
});

const DETAIL = "/officer/grievances/$id";

function OfficerDashboard() {
  const { user } = useAuth();
  const { grievances, officer } = useStaffPortal();
  const by = (fn) => grievances.filter(fn);
  const newAssignments = by((g) => g.status === "Assigned");
  const inProgress = by((g) => ["In Progress", "Reopened"].includes(g.status));
  const evidence = by((g) => g.status === "Resolution Submitted");
  const warnings = by((g) => slaState(g) === "approaching");
  const overdue = by((g) => ["breached", "escalated"].includes(slaState(g)));

  return (
    <div className="space-y-8">
      <section className="border-b border-border pb-6">
        <p className="eyebrow text-muted-foreground">
          Department Officer · {officer ? departmentName(officer.department) : ""}
        </p>
        <h1 className="mt-2 text-4xl">
          Good afternoon, <em className="font-normal">{user.name.split(" ")[0]}.</em>
        </h1>
        <p className="mt-2 text-charcoal/75">
          You can see only grievances assigned to you
          {officer ? ` in ${officer.areas.join(", ")}` : ""}.
        </p>
      </section>
      <StatGrid
        stats={[
          { label: "Assigned to me", value: grievances.length },
          { label: "New assignments", value: newAssignments.length, accent: "border-periwinkle" },
          { label: "Pending reviews", value: evidence.length, accent: "border-chartreuse" },
          { label: "In progress", value: inProgress.length, accent: "border-rose" },
          { label: "Evidence to verify", value: evidence.length, accent: "border-sage" },
          { label: "SLA warnings", value: warnings.length, accent: "border-chartreuse" },
          { label: "Overdue", value: overdue.length, accent: "border-destructive" },
        ]}
      />
      <div className="grid gap-6 md:grid-cols-2 2xl:grid-cols-4">
        <GrievanceMiniList
          title="Evidence awaiting verification"
          detailTo={DETAIL}
          grievances={evidence}
          meta={(g) => <span className="text-xs">From {personName(g.workerId)}</span>}
        />
        <GrievanceMiniList title="New assignments" detailTo={DETAIL} grievances={newAssignments} />
        <GrievanceMiniList
          title="SLA warnings"
          detailTo={DETAIL}
          grievances={warnings}
          meta={(g) => <SlaBadge grievance={g} />}
        />
        <GrievanceMiniList
          title="Overdue tasks"
          detailTo={DETAIL}
          grievances={overdue}
          meta={(g) => <SlaBadge grievance={g} />}
        />
      </div>
      <Panel title="Field worker progress">
        <ActivityFeed
          grievances={grievances}
          detailTo={DETAIL}
          types={["status", "evidence_submitted", "rework", "evidence_approved", "reassigned"]}
        />
      </Panel>
    </div>
  );
}
