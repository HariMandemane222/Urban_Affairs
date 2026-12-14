import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/common/Button";
import { useCitizenPortal } from "@/components/portal/CitizenPortalContext";
import { NotificationItem } from "@/components/portal/NotificationItem";
import { DemoNote, Panel, PortalHeading } from "@/components/portal/PortalUI";

export const Route = createFileRoute("/citizen/notifications")({
  head: () => ({ meta: [{ title: "Notifications — Citizen portal · Urban Affairs" }] }),
  component: NotificationsPage,
});

function NotificationsPage() {
  const { notifications, unreadCount, markAllRead, apiEnabled } = useCitizenPortal();
  const [showUnreadOnly, setShowUnreadOnly] = useState(false);
  const visible = showUnreadOnly ? notifications.filter((n) => !n.read) : notifications;
  const sorted = [...visible].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      <PortalHeading
        eyebrow="Citizen portal"
        title="Notifications"
        actions={
          <Button
            variant="secondary"
            onClick={markAllRead}
            disabled={unreadCount === 0}
            className="disabled:opacity-40"
          >
            Mark all as read
          </Button>
        }
      >
        Status updates and verification requests for your grievances. {unreadCount} unread.
      </PortalHeading>
      <div className="mb-4 flex gap-2" role="group" aria-label="Show">
        {[
          ["All", false],
          ["Unread", true],
        ].map(([label, value]) => (
          <button
            key={label}
            type="button"
            aria-pressed={showUnreadOnly === value}
            onClick={() => setShowUnreadOnly(value)}
            className={`rounded-sm border px-4 py-2 text-sm font-semibold ${showUnreadOnly === value ? "border-charcoal bg-charcoal text-ivory" : "border-border hover:border-charcoal"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <Panel>
        {sorted.length === 0 ? (
          <p className="px-5 py-10 text-center text-muted-foreground">No unread notifications.</p>
        ) : (
          <ul className="divide-y divide-border">
            {sorted.map((n) => (
              <NotificationItem key={n.id} notification={n} />
            ))}
          </ul>
        )}
      </Panel>
      <DemoNote className="mt-6">
        {apiEnabled
          ? "Notifications and read status are stored in the database."
          : "Backend unavailable: read status is kept only until you reload the page."}
      </DemoNote>
    </>
  );
}
