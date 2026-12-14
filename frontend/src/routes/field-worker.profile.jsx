import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@/auth/AuthContext";
import { DemoNote, Panel, PortalHeading } from "@/components/portal/PortalUI";
import { useFieldWorker } from "@/components/fieldworker/FieldWorkerContext";

export const Route = createFileRoute("/field-worker/profile")({
  head: () => ({
    meta: [
      { title: "Profile — Field Worker · Urban Affairs" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Profile,
});

function Profile() {
  const { user } = useAuth();
  const { profile } = useFieldWorker();
  const rows = [
    ["Name", user.name],
    ["Email", user.email],
    ["Employee ID", profile.employeeId],
    ["Department", profile.department],
    ["Service area", profile.area],
    ["Reporting officer", profile.supervisor],
  ];
  return (
    <>
      <PortalHeading eyebrow="Field Worker" title="Profile">
        Field worker accounts are created and managed by your department administrator.
      </PortalHeading>
      <Panel title="Account details">
        <dl className="divide-y divide-border px-5">
          {rows.map(([label, value]) => (
            <div key={label} className="grid gap-1 py-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
              <dt className="eyebrow text-[0.7rem] text-muted-foreground">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </Panel>
      <DemoNote className="mt-6">
        Profile changes will be possible once the backend is connected.
      </DemoNote>
    </>
  );
}
