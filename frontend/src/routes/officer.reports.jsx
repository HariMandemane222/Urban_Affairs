import { createFileRoute } from "@tanstack/react-router";
import { ReportsView } from "@/components/staff/StaffViews";

export const Route = createFileRoute("/officer/reports")({
  head: () => ({ meta: [{ title: "Reports — Department Officer · Urban Affairs" }] }),
  component: () => <ReportsView eyebrow="Department Officer" />,
});
