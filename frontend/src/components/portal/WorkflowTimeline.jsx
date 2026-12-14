import { WORKFLOW_STAGES, formatDateTime, stageLabel } from "@/data/citizenPortal";

// Completed stages come from the grievance's own timeline. Remaining stages are listed
// underneath as "Upcoming" so nothing in the future looks done.
function upcomingStages(grievance) {
  if (["Resolved", "Rejected", "Linked"].includes(grievance.status)) return [];
  // A reopened grievance goes back to assignment and re-work
  if (grievance.status === "Reopened")
    return WORKFLOW_STAGES.slice(WORKFLOW_STAGES.findIndex((s) => s.key === "assignment"));
  const lastDone = Math.max(
    ...grievance.timeline.map((e) => WORKFLOW_STAGES.findIndex((s) => s.key === e.stage)),
  );
  return WORKFLOW_STAGES.slice(lastDone + 1);
}

export function WorkflowTimeline({ grievance }) {
  const upcoming = upcomingStages(grievance);
  return (
    <ol aria-label="Grievance timeline">
      {grievance.timeline.map((entry, index) => {
        const warning = entry.stage === "rejected" || entry.stage === "reopened";
        return (
          <li
            key={index}
            className="relative border-l-2 border-charcoal pb-6 pl-6 last:pb-2"
            data-state="completed"
          >
            <span
              className={`absolute -left-[7px] top-1 h-3 w-3 rotate-45 ${warning ? "bg-rose ring-1 ring-charcoal" : "bg-charcoal"}`}
            />
            <p className="text-xs text-muted-foreground">{formatDateTime(entry.date)}</p>
            <p className="mt-0.5 font-semibold">{stageLabel(entry.stage)}</p>
            {entry.note && <p className="mt-1 text-sm text-charcoal/75">{entry.note}</p>}
          </li>
        );
      })}
      {upcoming.map((stage) => (
        <li
          key={stage.key}
          className="relative border-l-2 border-dashed border-border pb-4 pl-6 last:pb-0"
          data-state="upcoming"
        >
          <span className="absolute -left-[7px] top-1 h-3 w-3 rotate-45 border border-charcoal/40 bg-ivory" />
          <p className="text-sm text-muted-foreground">
            {stage.label} <span className="eyebrow ml-2 text-[0.65rem]">Upcoming</span>
          </p>
        </li>
      ))}
    </ol>
  );
}
