import { createFileRoute } from "@tanstack/react-router";
import { StaffProfile } from "@/components/staff/StaffViews";

export const Route = createFileRoute("/officer/profile")({
  head: () => ({ meta: [{ title: "Profile — Department Officer · Urban Affairs" }] }),
  component: () => <StaffProfile eyebrow="Department Officer" />,
});
