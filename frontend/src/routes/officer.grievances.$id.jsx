import { createFileRoute } from "@tanstack/react-router";
import { StaffGrievanceDetail } from "@/components/staff/StaffGrievanceDetail";

export const Route = createFileRoute("/officer/grievances/$id")({
  head: ({ params }) => ({
    meta: [{ title: `${params.id} — Department Officer · Urban Affairs` }],
  }),
  component: DetailPage,
});

function DetailPage() {
  const { id } = Route.useParams();
  return (
    <StaffGrievanceDetail id={id} backTo="/officer/grievances" backLabel="Assigned Grievances" />
  );
}
