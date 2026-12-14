import { createFileRoute, Link } from "@tanstack/react-router";
import { DemoNote, Panel, PortalHeading } from "@/components/portal/PortalUI";
import { useFieldWorker } from "@/components/fieldworker/FieldWorkerContext";
import { formatDateTime } from "@/data/citizenPortal";
import { WORKER_NOTIFICATION_LABELS } from "@/data/fieldWorker";

export const Route = createFileRoute("/field-worker/notifications")({
  head: () => ({
    meta: [
      { title: "Notifications — Field Worker · Urban Affairs" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Notifications,
});

function Notifications() {
  const { notifications, markRead, markAllRead, unreadCount, apiEnabled } = useFieldWorker();
  return (
    <>
      <PortalHeading
        eyebrow="Field Worker"
        title="Notifications"
        actions={
          unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="rounded-sm border border-charcoal px-4 py-2.5 text-sm font-semibold"
            >
              Mark all as read
            </button>
          )
        }
      >
        {unreadCount} unread
      </PortalHeading>
      <Panel>
        <ul className="divide-y divide-border">
          {notifications.map((n) => (
            <li
              key={n.id}
              className={`border-l-4 px-5 py-4 ${n.read ? "border-transparent" : "border-charcoal bg-sage/20"}`}
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="eyebrow text-charcoal/80">
                  {WORKER_NOTIFICATION_LABELS[n.type]}
                </span>
                {!n.read && (
                  <span className="rounded-sm bg-charcoal px-1.5 text-[0.7rem] font-bold uppercase text-ivory">
                    New
                  </span>
                )}
                <span className="text-xs text-muted-foreground">{formatDateTime(n.date)}</span>
              </div>
              <p className="mt-1.5">{n.message}</p>
              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                <Link
                  to="/field-worker/tasks/$id"
                  params={{ id: n.taskId }}
                  onClick={() => markRead(n.id)}
                  className="font-semibold underline underline-offset-4"
                >
                  View {n.taskId}
                </Link>
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="text-charcoal/70 underline underline-offset-4"
                  >
                    Mark as read
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Panel>
      <DemoNote className="mt-6">
        {apiEnabled
          ? "Notifications and read status are stored in the database."
          : "Backend unavailable: notifications are sample data for this session."}
      </DemoNote>
    </>
  );
}
