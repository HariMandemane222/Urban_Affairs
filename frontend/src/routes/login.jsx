import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/common/Button";
import { AuthLayout, DemoNotice } from "@/components/forms/AuthLayout";
import { TextField } from "@/components/forms/TextField";
import { PasswordField } from "@/components/forms/PasswordField";
import { useAuth } from "@/auth/AuthContext";
import { DEMO_PASSWORD, LOGIN_USERS, ROLES, mockLogin } from "@/auth/mockUsers";
import { apiLogin } from "@/lib/api";
import { loginSchema, validate } from "@/auth/validation";
import streetImage from "@/assets/hero-mumbai-street.jpg";

const DEMO_MODE = import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO_MODE === "true";

export const Route = createFileRoute("/login")({
  // ?redirect=/citizen/dashboard returns the user to the page they tried to open
  validateSearch: (search) =>
    typeof search["redirect"] === "string" ? { redirect: search["redirect"] } : {},
  head: () => ({
    meta: [
      { title: "Log in — Urban Affairs" },
      { name: "description", content: "Log in to Urban Affairs to report and track civic issues." },
      { property: "og:title", content: "Log in — Urban Affairs" },
      { property: "og:description", content: "Log in to report and track civic issues." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { redirect } = Route.useSearch();
  const navigate = useNavigate();
  const { signIn } = useAuth();
  const [form, setForm] = useState({ email: "", password: "", remember: false });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");

  const update = (field) => (event) => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFormError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const { data, errors: fieldErrors } = validate(loginSchema, form);
    if (fieldErrors) return setErrors(fieldErrors);
    setFormError("");

    try {
      const result = await apiLogin(data.email, data.password);
      const user = {
        id: result.user.id,
        name: result.user.full_name,
        email: result.user.email,
        role: result.user.role,
      };
      signIn(user, form.remember, { access: result.access, refresh: result.refresh });
      const home = ROLES[user.role].home;
      navigate({
        to: redirect && redirect.startsWith(home.replace(/[^/]+$/, "")) ? redirect : home,
      });
      return;
    } catch (error) {
      // Browser-only demo accounts are restricted to development/demo builds.
      const demoUser = DEMO_MODE ? mockLogin(data.email, data.password) : null;
      if (!demoUser) {
        return setFormError(
          error.status === 401
            ? "That email and password don't match any account."
            : "The server is unavailable. Start Django or try again later.",
        );
      }
      signIn(demoUser, form.remember);
      const home = ROLES[demoUser.role].home;
      navigate({
        to: redirect && redirect.startsWith(home.replace(/[^/]+$/, "")) ? redirect : home,
      });
      return;
    }
  };

  return (
    <AuthLayout
      label="Log in"
      title={
        <>
          Welcome <em className="font-normal">back.</em>
        </>
      }
      intro="Log in to report issues, follow your complaints and, for staff, manage the work in your portal."
      image={streetImage}
      imageAlt="Evening traffic on a heritage street in Mumbai"
      caption={
        <>
          <em className="font-serif text-charcoal">Fort, Mumbai.</em> One account follows every
          report you make, from filing to closure.
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {formError && (
          <p role="alert" className="border-l-4 border-destructive bg-card p-4 text-base">
            {formError}
          </p>
        )}
        <TextField
          id="email"
          label="Email address"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={update("email")}
          error={errors.email}
        />
        <PasswordField
          id="password"
          label="Password"
          autoComplete="current-password"
          value={form.password}
          onChange={update("password")}
          error={errors.password}
        />
        <div className="flex items-center justify-between gap-4">
          <label className="flex items-center gap-2 text-base">
            <input
              type="checkbox"
              checked={form.remember}
              onChange={update("remember")}
              className="h-4 w-4 accent-charcoal"
            />
            Remember me
          </label>
          <Link
            to="/forgot-password"
            className="text-base font-semibold underline underline-offset-4"
          >
            Forgot password?
          </Link>
        </div>
        <Button type="submit" className="w-full">
          Log in
        </Button>
        <p className="text-center text-base text-charcoal/80">
          New to Urban Affairs?{" "}
          <Link to="/register" className="font-semibold underline underline-offset-4">
            Create a citizen account
          </Link>
        </p>
      </form>

      {DEMO_MODE && (
        <div className="mt-12 space-y-4">
          <DemoNotice>
            <strong className="font-semibold">Demonstration sign-in.</strong> These sample accounts
            open each portal. Sign-in here runs in the browser only and is not secure. Every
            password is <code className="font-mono">{DEMO_PASSWORD}</code>.
          </DemoNotice>
          <div>
            <h2 className="mb-2 text-base font-semibold">Choose an account</h2>
            <p className="mb-3 text-sm text-muted-foreground">
              Select a person to fill the login fields automatically.
            </p>
          </div>
          <ul className="divide-y divide-border border-y border-border">
            {LOGIN_USERS.map((user) => (
              <li key={user.id} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="text-base font-semibold">{user.name}</p>
                  <p className="text-sm text-charcoal/80">{user.department}</p>
                </div>
                <button
                  type="button"
                  disabled={!user.credentialsAvailable}
                  className="shrink-0 text-sm font-semibold underline underline-offset-4 disabled:cursor-not-allowed disabled:no-underline disabled:opacity-50"
                  onClick={() => {
                    if (!user.credentialsAvailable) return;
                    setForm((current) => ({
                      ...current,
                      email: user.email,
                      password: DEMO_PASSWORD,
                    }));
                    setErrors({});
                    setFormError("");
                  }}
                >
                  {user.credentialsAvailable ? "Use account" : "Not configured"}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </AuthLayout>
  );
}
