import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { MapPinned } from "lucide-react";
import { DemoNote, Panel, PortalHeading } from "@/components/portal/PortalUI";
import { ConfirmDialog } from "@/components/fieldworker/FieldWorkerUI";
import { TextField } from "@/components/forms/TextField";
import { useSuperAdmin } from "@/components/superadmin/SuperAdminContext";
import { ActiveBadge, SelectField } from "@/components/superadmin/SuperAdminUI";
import { MONITORED_GRIEVANCES, ZONES } from "@/data/superAdmin";

export const Route = createFileRoute("/super-admin/service-areas")({
  head: () => ({
    meta: [
      { title: "Service Areas — Super Admin · Urban Affairs" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ServiceAreas,
});

const EMPTY = { name: "", city: "", ward: "", zone: "" };

function ServiceAreas() {
  const { areas, saveArea, setAreaActive } = useSuperAdmin();
  const [zone, setZone] = useState("all");
  const [editing, setEditing] = useState(null); // { area | null }
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [toggle, setToggle] = useState(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");
  const zoneOptions = [...new Set([...ZONES, ...areas.map((area) => area.zone).filter(Boolean)])];
  const shown = areas.filter((a) => zone === "all" || a.zone === zone);
  const grievanceCount = (name) => MONITORED_GRIEVANCES.filter((g) => g.locality === name).length;

  const openForm = (area) => {
    setForm(
      area
        ? {
            name: area.name,
            city: area.city || "",
            ward: area.ward,
            zone: area.zone,
          }
        : EMPTY,
    );
    setErrors({});
    setEditing({ area });
  };
  async function save() {
    const found = {};
    if (form.name.trim().length < 2) found.name = "Enter the area name.";
    if (!form.city.trim()) found.city = "Enter the city.";
    if (!form.ward.trim()) found.ward = "Enter the ward.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    setActionError("");
    try {
      await saveArea(
        { ...form, name: form.name.trim(), city: form.city.trim(), ward: form.ward.trim() },
        editing.area,
      );
      setEditing(null);
    } catch (error) {
      setActionError(error.message || "Could not save this service area. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PortalHeading
        eyebrow="Super Admin"
        title="City and Service Areas"
        actions={
          <button
            type="button"
            onClick={() => openForm(null)}
            className="rounded-sm bg-charcoal px-5 py-3 text-sm font-semibold text-ivory"
          >
            Add service area
          </button>
        }
      >
        Manage the city, zone, ward and locality records used to route reports.
      </PortalHeading>
      <div className="mb-6 flex items-center gap-4 rounded-sm border border-dashed border-charcoal/40 bg-sage/20 p-5 text-sm">
        <MapPinned className="h-6 w-6 shrink-0" />
        <span>
          City map of {ZONES.length} zones and {areas.length} service areas will appear here once a
          maps service is connected.
        </span>
      </div>
      <div className="mb-4 max-w-xs">
        <SelectField
          id="zone"
          label="Zone"
          value={zone}
          onChange={setZone}
          allLabel="All zones"
          options={zoneOptions.map((z) => [z, z])}
        />
      </div>
      <Panel>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[52rem] text-left text-sm">
            <thead className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                {["Area", "Zone", "Ward", "Grievances", "Status", ""].map((h) => (
                  <th key={h} className="px-4 py-3 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {shown.map((a) => (
                <tr key={a.id} className="align-top">
                  <td className="px-4 py-3">
                    <strong>{a.name}</strong>
                    <br />
                    <span className="text-xs text-muted-foreground">
                      {a.city || "City not set"}
                    </span>
                  </td>
                  <td className="px-4 py-3">{a.zone || "Not specified"}</td>
                  <td className="px-4 py-3">{a.ward}</td>
                  <td className="px-4 py-3">{grievanceCount(a.name)}</td>
                  <td className="px-4 py-3">
                    <ActiveBadge active={a.active} />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <button
                      type="button"
                      onClick={() => openForm(a)}
                      className="mr-3 font-semibold underline underline-offset-4"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActionError("");
                        setToggle(a);
                      }}
                      className="font-semibold underline underline-offset-4"
                    >
                      {a.active ? "Deactivate" : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {shown.length === 0 && (
          <p className="px-5 py-10 text-center text-muted-foreground">
            No service areas in this zone.
          </p>
        )}
      </Panel>
      <DemoNote className="mt-6">
        Service-area details are saved to the configured database. Grievance counts are illustrative
        sample data.
      </DemoNote>

      <ConfirmDialog
        open={Boolean(editing)}
        title={editing?.area ? "Edit service area" : "Add service area"}
        confirmLabel="Save"
        onCancel={() => setEditing(null)}
        onConfirm={save}
        confirmDisabled={saving}
      >
        <div className="space-y-4">
          <TextField
            id="area-city"
            label="City"
            value={form.city}
            error={errors.city}
            onChange={(e) => setForm((current) => ({ ...current, city: e.target.value }))}
          />
          <TextField
            id="area-name"
            label="Area name"
            value={form.name}
            error={errors.name}
            onChange={(e) => setForm((current) => ({ ...current, name: e.target.value }))}
          />
          <TextField
            id="area-ward"
            label="Ward"
            value={form.ward}
            error={errors.ward}
            onChange={(e) => setForm((current) => ({ ...current, ward: e.target.value }))}
          />
          <SelectField
            id="area-zone"
            label="Zone"
            value={form.zone}
            onChange={(z) => setForm((current) => ({ ...current, zone: z }))}
            options={[["", "Not specified"], ...zoneOptions.map((z) => [z, z])]}
          />
          {actionError && (
            <p role="alert" className="text-sm text-destructive">
              {actionError}
            </p>
          )}
        </div>
      </ConfirmDialog>
      <ConfirmDialog
        open={Boolean(toggle)}
        title={toggle?.active ? "Deactivate service area?" : "Activate service area?"}
        confirmLabel="Confirm"
        onCancel={() => setToggle(null)}
        onConfirm={async () => {
          setActionError("");
          try {
            await setAreaActive(toggle, !toggle.active);
            setToggle(null);
          } catch (error) {
            setActionError(error.message || "Could not update this service area.");
          }
        }}
      >
        <p>
          {toggle?.active
            ? `New reports from ${toggle?.name} will not be routed until it is reactivated.`
            : `${toggle?.name} will receive and route reports again.`}
        </p>
        {actionError && (
          <p role="alert" className="text-sm text-destructive">
            {actionError}
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
