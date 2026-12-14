import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { Panel, PortalHeading } from "@/components/portal/PortalUI";
import { useStaffPortal } from "@/components/staff/StaffPortalContext";
import { EvidenceReview } from "@/components/staff/StaffForms";
import { HistoryList } from "@/components/staff/StaffUI";
import { formatDateTime } from "@/data/citizenPortal";
import { personName } from "@/data/staffPortal";

export const Route = createFileRoute("/officer/verification")({
  head: () => ({ meta: [{ title: "Evidence Verification — Department Officer · Urban Affairs" }] }),
  component: VerificationPage,
});

function VerificationPage() {
  const { grievances } = useStaffPortal();
  const queue = grievances.filter((g) => g.status === "Resolution Submitted");
  const [selectedId, setSelectedId] = useState(queue[0]?.id ?? null);
  // Keep showing the reviewed grievance after a decision so the updated history is visible
  const selected = grievances.find((g) => g.id === selectedId);

  return (
    <>
      <PortalHeading eyebrow="Department Officer" title="Evidence Verification">
        Field workers' resolution submissions wait here. A grievance moves to the citizen for
        confirmation only after you approve the evidence.
      </PortalHeading>
      <div className="grid gap-8 xl:grid-cols-[20rem_minmax(0,1fr)]">
        <Panel title={`Awaiting verification (${queue.length})`} className="self-start">
          {queue.length === 0 ? (
            <p className="px-5 py-6 text-sm text-muted-foreground">
              No evidence is waiting for review.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {queue.map((g) => (
                <li key={g.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(g.id)}
                    className={cn(
                      "block w-full px-5 py-3 text-left hover:bg-sage/20",
                      selectedId === g.id && "bg-sage/30",
                    )}
                  >
                    <span className="block font-mono text-xs text-muted-foreground">
                      {g.id} · {personName(g.workerId)}
                    </span>
                    <span className="block text-sm font-medium">{g.title}</span>
                    <span className="block text-xs text-muted-foreground">
                      Submitted {formatDateTime(g.resolution.date)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        {selected ? (
          <div className="space-y-8">
            <Panel
              title={`${selected.id} · ${selected.title}`}
              action={
                <Link
                  to="/officer/grievances/$id"
                  params={{ id: selected.id }}
                  className="text-sm font-semibold underline underline-offset-4"
                >
                  Full details
                </Link>
              }
            >
              <div className="p-5">
                {selected.status === "Resolution Submitted" ? (
                  <EvidenceReview grievance={selected} />
                ) : (
                  <p
                    role="status"
                    className="border-l-4 border-charcoal bg-sage/40 p-4 font-semibold"
                  >
                    {selected.status === "Awaiting Citizen Verification"
                      ? "Evidence approved. The citizen has been asked to confirm the resolution (simulated)."
                      : "Sent back for rework. The grievance has returned to In Progress."}
                  </p>
                )}
              </div>
            </Panel>
            <Panel title="Activity history">
              <div className="p-5">
                <HistoryList history={selected.history} />
              </div>
            </Panel>
          </div>
        ) : (
          <Panel>
            <p className="p-5 text-muted-foreground">Select a submission to review its evidence.</p>
          </Panel>
        )}
      </div>
    </>
  );
}
