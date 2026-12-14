import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/common/Button";
import { AuthLayout, DemoNotice } from "@/components/forms/AuthLayout";
import { PasswordField } from "@/components/forms/PasswordField";
import { resetPasswordSchema, validate } from "@/auth/validation";
import { apiPost } from "@/lib/api";
import streetlightsImage from "@/assets/streetlights-night.jpg";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Set a new password — Urban Affairs" },
      { name: "description", content: "Choose a new password for your Urban Affairs account." },
      { property: "og:title", content: "Set a new password — Urban Affairs" },
      {
        property: "og:description",
        content: "Choose a new password for your Urban Affairs account.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResetPasswordPage,
});

// Demo of the screen a reset link will open. Django will verify the link's token later.
function ResetPasswordPage() {
  const [form, setForm] = useState({ password: "", confirmPassword: "" });
  const [errors, setErrors] = useState({});
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState("");

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const { errors: fieldErrors } = validate(resetPasswordSchema, form);
    if (fieldErrors) return setErrors(fieldErrors);
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) return setError("This reset link is missing or invalid.");
    apiPost("/auth/password-reset/confirm/", { token, password: form.password })
      .then(() => setChecked(true))
      .catch((requestError) => setError(requestError.message));
  };

  return (
    <AuthLayout
      label="Account recovery"
      title={
        <>
          Set a new <em className="font-normal">password.</em>
        </>
      }
      image={streetlightsImage}
      imageAlt="Streetlights along a quiet road in Pune at night"
      caption={
        <>
          <em className="font-serif text-charcoal">Baner, Pune.</em> Choose something only you would
          know.
        </>
      }
    >
      {checked ? (
        <div role="status" className="space-y-6">
          <DemoNotice>
            Your password has been changed. You can now sign in with the new password.
          </DemoNotice>
          <Button to="/login" className="w-full">
            Back to login
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          {error && (
            <p className="rounded border border-rose-300 bg-rose-50 p-3 text-sm">{error}</p>
          )}
          <PasswordField
            id="password"
            label="New password"
            autoComplete="new-password"
            value={form.password}
            onChange={update("password")}
            error={errors.password}
            hint="At least 8 characters, with a letter and a number."
          />
          <PasswordField
            id="confirmPassword"
            label="Confirm new password"
            autoComplete="new-password"
            value={form.confirmPassword}
            onChange={update("confirmPassword")}
            error={errors.confirmPassword}
          />
          <Button type="submit" className="w-full">
            Save new password
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
