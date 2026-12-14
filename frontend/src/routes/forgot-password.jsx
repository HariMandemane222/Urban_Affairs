import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/common/Button";
import { AuthLayout, DemoNotice } from "@/components/forms/AuthLayout";
import { TextField } from "@/components/forms/TextField";
import { forgotPasswordSchema, validate } from "@/auth/validation";
import { apiPost } from "@/lib/api";
import streetlightsImage from "@/assets/streetlights-night.jpg";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "Forgot password — Urban Affairs" },
      { name: "description", content: "Recover access to your Urban Affairs account." },
      { property: "og:title", content: "Forgot password — Urban Affairs" },
      { property: "og:description", content: "Recover access to your Urban Affairs account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [checked, setChecked] = useState(false);

  const handleSubmit = (event) => {
    event.preventDefault();
    const { errors } = validate(forgotPasswordSchema, { email });
    if (errors) return setError(errors.email);
    apiPost("/auth/password-reset/", { email: email.trim() })
      .then(() => setChecked(true))
      .catch((requestError) => setError(requestError.message));
  };

  return (
    <AuthLayout
      label="Account recovery"
      title={
        checked ? (
          <>
            Request <em className="font-normal">noted.</em>
          </>
        ) : (
          <>
            Forgot your <em className="font-normal">password?</em>
          </>
        )
      }
      intro={
        checked
          ? undefined
          : "Enter the email address on your account and we'll explain how to reset your password."
      }
      image={streetlightsImage}
      imageAlt="Streetlights along a quiet road in Pune at night"
      caption={
        <>
          <em className="font-serif text-charcoal">Baner, Pune.</em> We'll help you find your way
          back in.
        </>
      }
    >
      {checked ? (
        <div role="status" className="space-y-6">
          <DemoNotice>
            Check your email for reset instructions. For security, the response is the same whether
            the account exists.
          </DemoNotice>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          <TextField
            id="email"
            label="Email address"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setError("");
            }}
            error={error}
          />
          <Button type="submit" className="w-full">
            Send reset instructions
          </Button>
        </form>
      )}
      <Link
        to="/login"
        className="mt-8 inline-flex items-center gap-2 text-base font-semibold hover:underline"
      >
        <ArrowLeft className="h-4 w-4" /> Back to login
      </Link>
    </AuthLayout>
  );
}
