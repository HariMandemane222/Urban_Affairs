import { createFileRoute } from "@tanstack/react-router";
import { StaffNotifications } from "@/components/staff/StaffViews";

export const Route = createFileRoute("/officer/notifications")({
  head: () => ({ meta: [{ title: "Notifications — Department Officer · Urban Affairs" }] }),
  component: () => (
    <StaffNotifications eyebrow="Department Officer" detailTo="/officer/grievances/$id" />
  ),
});
