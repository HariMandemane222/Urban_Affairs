import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/common/Button";
import { AuthLayout, DemoNotice } from "@/components/forms/AuthLayout";
import { TextField } from "@/components/forms/TextField";
import { PasswordField } from "@/components/forms/PasswordField";
import { registerSchema, validate } from "@/auth/validation";
import { useAuth } from "@/auth/AuthContext";
import { apiRegister } from "@/lib/api";
import { CITIES } from "@/data/issues";
import citizenImage from "@/assets/citizen-reporting.jpg";

const EMPTY_FORM = {
  fullName: "",
  email: "",
  mobile: "",
  password: "",
  confirmPassword: "",
  city: "",
  address: "",
  acceptTerms: false,
};

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [
      { title: "Create a citizen account — Urban Affairs" },
      {
        name: "description",
        content: "Register as a citizen to report civic issues and follow them to resolution.",
      },
      { property: "og:title", content: "Create a citizen account — Urban Affairs" },
      {
        property: "og:description",
        content: "Register to report civic issues and follow them to resolution.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RegisterPage,
});

// Only citizens can self-register. Staff accounts are created by administrators.
function RegisterPage() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState("");
  const { signIn } = useAuth();
  const navigate = useNavigate();

  const update = (field) => (event) => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const { data, errors: fieldErrors } = validate(registerSchema, form);
    if (fieldErrors) {
      setErrors(fieldErrors);
      document.getElementById(Object.keys(fieldErrors)[0])?.focus();
      return;
    }
    setFormError("");
    try {
      const result = await apiRegister(data);
      signIn(
        {
          id: result.user.id,
          name: result.user.full_name,
          email: result.user.email,
          role: result.user.role,
        },
        true,
        { access: result.access, refresh: result.refresh },
      );
      navigate({ to: "/citizen/dashboard" });
    } catch (error) {
      setFormError(error.body?.email?.[0] ?? error.message ?? "Registration failed.");
    }
  };

  const layout = {
    image: citizenImage,
    imageAlt: "A resident photographs a broken streetlight in Bengaluru",
    caption: (
      <>
        <em className="font-serif text-charcoal">Ward 125, Bengaluru.</em> Residents are the city's
        first inspectors.
      </>
    ),
  };

  if (submitted) {
    return (
      <AuthLayout
        {...layout}
        label="Registration"
        title={
          <>
            Details <em className="font-normal">checked.</em>
          </>
        }
      >
        <div role="status" className="space-y-6">
          <DemoNotice>
            <strong className="font-semibold">This is a demonstration.</strong> Your details passed
            every check, but no account has been created and nothing was stored. Registration will
            work once the Urban Affairs server is connected.
          </DemoNotice>
          <p className="text-lg text-charcoal/80">
            To explore the citizen portal now, log in with the sample citizen account.
          </p>
          <Button to="/login" className="w-full">
            Go to login
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      {...layout}
      label="Citizen registration"
      title={
        <>
          Join your <em className="font-normal">city's record.</em>
        </>
      }
      intro="Create a citizen account to report issues and follow every report to resolution. Your contact details are never shown publicly."
    >
      <form onSubmit={handleSubmit} noValidate className="grid gap-6 sm:grid-cols-2">
        {formError && (
          <p role="alert" className="border-l-4 border-destructive bg-card p-4 sm:col-span-2">
            {formError}
          </p>
        )}
        <TextField
          id="fullName"
          label="Full name"
          autoComplete="name"
          value={form.fullName}
          onChange={update("fullName")}
          error={errors.fullName}
          className="sm:col-span-2"
        />
        <TextField
          id="email"
          label="Email address"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={update("email")}
          error={errors.email}
        />
        <TextField
          id="mobile"
          label="Mobile number"
          type="tel"
          autoComplete="tel"
          placeholder="98765 43210"
          value={form.mobile}
          onChange={update("mobile")}
          error={errors.mobile}
        />
        <PasswordField
          id="password"
          label="Password"
          autoComplete="new-password"
          value={form.password}
          onChange={update("password")}
          error={errors.password}
          hint="At least 8 characters, with a letter and a number."
        />
        <PasswordField
          id="confirmPassword"
          label="Confirm password"
          autoComplete="new-password"
          value={form.confirmPassword}
          onChange={update("confirmPassword")}
          error={errors.confirmPassword}
        />
        <TextField
          id="city"
          label="City"
          as="select"
          value={form.city}
          onChange={update("city")}
          error={errors.city}
          className="sm:col-span-2"
        >
          <option value="">Choose your city</option>
          {CITIES.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </TextField>
        <TextField
          id="address"
          label="Residential address"
          as="textarea"
          rows={3}
          autoComplete="street-address"
          value={form.address}
          onChange={update("address")}
          error={errors.address}
          className="sm:col-span-2"
        />
        <div className="sm:col-span-2">
          <label className="flex items-start gap-3 text-base">
            <input
              id="acceptTerms"
              type="checkbox"
              checked={form.acceptTerms}
              onChange={update("acceptTerms")}
              aria-describedby={errors.acceptTerms ? "acceptTerms-error" : undefined}
              className="mt-1 h-4 w-4 shrink-0 accent-charcoal"
            />
            <span>
              I agree to the terms of use and understand that my reports, but not my personal
              details, will be visible publicly.
            </span>
          </label>
          {errors.acceptTerms && (
            <p id="acceptTerms-error" className="mt-2 text-sm text-destructive">
              {errors.acceptTerms}
            </p>
          )}
        </div>
        <div className="space-y-5 sm:col-span-2">
          <Button type="submit" className="w-full">
            Create citizen account
          </Button>
          <p className="text-center text-base text-charcoal/80">
            Already registered?{" "}
            <Link to="/login" className="font-semibold underline underline-offset-4">
              Log in
            </Link>
          </p>
          <p className="text-sm text-muted-foreground">
            Staff accounts for departments, officers and field workers are created by administrators
            and cannot be registered here.
          </p>
        </div>
      </form>
    </AuthLayout>
  );
}
