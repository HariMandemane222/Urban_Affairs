import { Link } from "@tanstack/react-router";
import { useCitizenPortal } from "@/components/portal/CitizenPortalContext";
import { NOTIFICATION_LABELS, formatDateTime } from "@/data/citizenPortal";

// One notification row; used by the dashboard and the notification centre.
export function NotificationItem({ notification: n, compact = false }) {
  const { markRead } = useCitizenPortal();
  const highlight =
    n.type === "verification_requested"
      ? "border-periwinkle"
      : n.read
        ? "border-transparent"
        : "border-charcoal";
  return (
    <li className={`border-l-4 px-5 py-4 ${highlight} ${n.read ? "" : "bg-sage/20"}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="eyebrow text-charcoal/80">{NOTIFICATION_LABELS[n.type]}</span>
        {!n.read && (
          <span className="rounded-sm bg-charcoal px-1.5 text-[0.7rem] font-bold uppercase text-ivory">
            New
          </span>
        )}
        <span className="text-xs text-muted-foreground">{formatDateTime(n.date)}</span>
      </div>
      <p className="mt-1.5 text-[0.95rem]">{n.message}</p>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <Link
          to="/citizen/grievances/$id"
          params={{ id: n.grievanceId }}
          onClick={() => markRead(n.id)}
          className="font-semibold underline underline-offset-4"
        >
          {n.type === "verification_requested" ? "Review resolution" : `View ${n.grievanceId}`}
        </Link>
        {!n.read && !compact && (
          <button
            type="button"
            onClick={() => markRead(n.id)}
            className="text-charcoal/70 underline underline-offset-4 hover:text-charcoal"
          >
            Mark as read
          </button>
        )}
      </div>
    </li>
  );
}
