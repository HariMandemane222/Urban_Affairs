import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/common/Button";
import { TextField } from "@/components/forms/TextField";
import { PasswordField } from "@/components/forms/PasswordField";
import { changePasswordSchema, profileSchema, validate } from "@/auth/validation";
import { useCitizenPortal } from "@/components/portal/CitizenPortalContext";
import { DemoNote, Panel, PortalHeading } from "@/components/portal/PortalUI";
import { CITIES } from "@/data/issues";
import { apiPatch, apiPost } from "@/lib/api";

export const Route = createFileRoute("/citizen/profile")({
  head: () => ({ meta: [{ title: "Profile and Settings — Citizen portal · Urban Affairs" }] }),
  component: ProfilePage,
});

const PROFILE_FIELDS = [
  ["fullName", "Full name"],
  ["email", "Email"],
  ["mobile", "Mobile number"],
  ["city", "City"],
  ["address", "Residential address"],
];

function ProfilePage() {
  return (
    <>
      <PortalHeading eyebrow="Citizen portal" title="Profile and Settings">
        Your contact details are visible only to the officers handling your grievances, never on
        public pages.
      </PortalHeading>
      <div className="grid gap-8 xl:grid-cols-2">
        <ProfileDetails />
        <div className="space-y-8">
          <ChangePassword />
          <NotificationPreferences />
        </div>
      </div>
    </>
  );
}

function ProfileDetails() {
  const { profile, setProfile, apiEnabled } = useCitizenPortal();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(profile);
  const [errors, setErrors] = useState({});
  const [saved, setSaved] = useState(false);

  async function save(event) {
    event.preventDefault();
    const { data, errors: found } = validate(profileSchema, draft);
    if (found) return setErrors(found);
    try {
      if (apiEnabled) {
        const saved = await apiPatch("/auth/me/", {
          full_name: data.fullName,
          email: data.email,
          phone: data.mobile,
          city: data.city,
          address: data.address,
        });
        setProfile({
          ...data,
          fullName: saved.full_name,
          email: saved.email,
          mobile: saved.phone || "",
          city: saved.city || "",
          address: saved.address || "",
        });
      } else {
        setProfile(data);
      }
      setEditing(false);
      setSaved(true);
    } catch (error) {
      setErrors({ form: error.message || "Could not save your profile." });
    }
  }

  const field = (id) => ({
    id,
    value: draft[id],
    error: errors[id],
    onChange: (e) => {
      setDraft({ ...draft, [id]: e.target.value });
      setErrors((current) => ({ ...current, [id]: undefined }));
    },
  });

  return (
    <Panel
      title="Personal details"
      action={
        !editing && (
          <button
            type="button"
            className="text-sm font-semibold underline underline-offset-4"
            onClick={() => {
              setDraft(profile);
              setEditing(true);
              setSaved(false);
            }}
          >
            Edit profile
          </button>
        )
      }
    >
      {editing ? (
        <form onSubmit={save} noValidate className="space-y-5 p-5">
          {errors.form && (
            <p role="alert" className="text-sm text-destructive">
              {errors.form}
            </p>
          )}
          <TextField label="Full name" {...field("fullName")} />
          <TextField label="Email" type="email" {...field("email")} />
          <TextField label="Mobile number" type="tel" {...field("mobile")} />
          <TextField label="City" as="select" {...field("city")}>
            {CITIES.map((city) => (
              <option key={city}>{city}</option>
            ))}
          </TextField>
          <TextField label="Residential address" as="textarea" rows={3} {...field("address")} />
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button type="submit">Save changes</Button>
            <Button
              variant="secondary"
              onClick={() => {
                setEditing(false);
                setErrors({});
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <div className="p-5">
          <dl className="divide-y divide-border">
            {PROFILE_FIELDS.map(([key, label]) => (
              <div key={key} className="grid gap-1 py-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
                <dt className="eyebrow text-muted-foreground">{label}</dt>
                <dd className="break-words">{profile[key]}</dd>
              </div>
            ))}
          </dl>
          {saved && (
            <p role="status" className="mt-3 text-sm font-semibold">
              Changes applied for this session.
            </p>
          )}
        </div>
      )}
      {!apiEnabled && (
        <DemoNote className="m-5 mt-0">
          Profile changes are kept only until you reload the page.
        </DemoNote>
      )}
    </Panel>
  );
}

function ChangePassword() {
  const empty = { currentPassword: "", password: "", confirmPassword: "" };
  const [values, setValues] = useState(empty);
  const [errors, setErrors] = useState({});
  const [done, setDone] = useState(false);
  const [serverError, setServerError] = useState("");
  const { apiEnabled } = useCitizenPortal();

  async function submit(event) {
    event.preventDefault();
    const { errors: found } = validate(changePasswordSchema, values);
    setErrors(found ?? {});
    setServerError("");
    if (!found) {
      if (apiEnabled) {
        try {
          await apiPost("/auth/password-change/", {
            current_password: values.currentPassword,
            password: values.password,
          });
        } catch (error) {
          setServerError(error.message || "Could not change your password.");
          return;
        }
      }
      setValues(empty);
      setDone(true);
    }
  }
  const field = (id) => ({
    id,
    value: values[id],
    error: errors[id],
    onChange: (e) => {
      setValues({ ...values, [id]: e.target.value });
      setDone(false);
    },
  });

  return (
    <Panel title="Change password">
      <form onSubmit={submit} noValidate className="space-y-5 p-5">
        <PasswordField
          label="Current password"
          autoComplete="current-password"
          {...field("currentPassword")}
        />
        <PasswordField
          label="New password"
          autoComplete="new-password"
          hint="At least 8 characters with a letter and a number."
          {...field("password")}
        />
        <PasswordField
          label="Confirm new password"
          autoComplete="new-password"
          {...field("confirmPassword")}
        />
        <Button type="submit">Update password</Button>
        {serverError && (
          <p role="alert" className="text-sm text-destructive">
            {serverError}
          </p>
        )}
        {done && (
          <p role="status" className="text-sm font-semibold">
            {apiEnabled
              ? "Password changed successfully."
              : "Password form validated for this demo session."}
          </p>
        )}
      </form>
    </Panel>
  );
}

function NotificationPreferences() {
  const { notificationPreferences, saveNotificationPreferences, apiEnabled } = useCitizenPortal();
  const [prefs, setPrefs] = useState(notificationPreferences);
  const [saved, setSaved] = useState(false);
  useEffect(() => setPrefs(notificationPreferences), [notificationPreferences]);
  const options = [
    ["statusUpdates", "Status updates on my grievances"],
    ["verification", "Verification requests when work is completed"],
    ["email", "Send a copy by email"],
    ["sms", "Send a copy by SMS"],
  ];
  return (
    <Panel title="Notification preferences">
      <div className="divide-y divide-border px-5">
        {options.map(([key, label]) => (
          <label key={key} className="flex cursor-pointer items-center justify-between gap-4 py-4">
            <span>{label}</span>
            <input
              type="checkbox"
              checked={prefs[key]}
              onChange={(e) => {
                setPrefs((current) => ({ ...current, [key]: e.target.checked }));
                setSaved(false);
              }}
              className="h-5 w-5 shrink-0 accent-charcoal"
            />
          </label>
        ))}
      </div>
      <div className="flex items-center gap-4 p-5 pt-2">
        <Button
          type="button"
          onClick={async () => {
            await saveNotificationPreferences(prefs);
            setSaved(true);
          }}
        >
          Save preferences
        </Button>
        {saved && (
          <p role="status" className="text-sm font-semibold">
            Preferences saved.
          </p>
        )}
      </div>
      {!apiEnabled && (
        <DemoNote className="m-5 mt-0">Preferences are saved for this demo session.</DemoNote>
      )}
    </Panel>
  );
}
