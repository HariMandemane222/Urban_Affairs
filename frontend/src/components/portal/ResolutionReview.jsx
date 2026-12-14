import { useState } from "react";
import { Button } from "@/components/common/Button";
import { FieldMessage, inputClass } from "@/components/forms/TextField";
import { useCitizenPortal } from "@/components/portal/CitizenPortalContext";
import { DemoNote } from "@/components/portal/PortalUI";
import { formatDateTime } from "@/data/citizenPortal";

// Citizen verification step: shown once the field worker's evidence is approved by the officer.
// Closure only happens when the citizen confirms here.
export function ResolutionReview({ grievance }) {
  const { confirmResolution, reopenGrievance } = useCitizenPortal();
  const [mode, setMode] = useState("review"); // review | reopen
  const [remarks, setRemarks] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submitReopen(event) {
    event.preventDefault();
    if (remarks.trim().length < 15)
      return setError("Please describe what is still wrong (at least 15 characters).");
    setSubmitting(true);
    setError("");
    try {
      await reopenGrievance(grievance.id, remarks.trim());
    } catch (submitError) {
      setError(
        submitError?.message || "The reopening request could not be saved. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function confirm() {
    setSubmitting(true);
    setError("");
    try {
      await confirmResolution(grievance.id);
    } catch (submitError) {
      setError(submitError?.message || "Confirmation could not be saved. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      className="rounded-sm border-2 border-charcoal bg-card"
      aria-labelledby="verify-heading"
    >
      <div className="border-b border-border bg-periwinkle/50 px-5 py-4">
        <p className="eyebrow">Verification requested</p>
        <h2 id="verify-heading" className="mt-1 text-2xl">
          Has this issue been fixed?
        </h2>
      </div>
      <div className="space-y-5 p-5">
        <ResolutionEvidence resolution={grievance.resolution} />
        {mode === "review" ? (
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button disabled={submitting} onClick={confirm}>
              {submitting ? "Saving…" : "Confirm Resolution"}
            </Button>
            <Button disabled={submitting} variant="secondary" onClick={() => setMode("reopen")}>
              Issue Not Fixed
            </Button>
          </div>
        ) : (
          <form
            onSubmit={submitReopen}
            noValidate
            className="space-y-3 border-t border-border pt-5"
          >
            <label htmlFor="reopen-remarks" className="eyebrow block text-charcoal/80">
              What is still wrong?
            </label>
            <textarea
              id="reopen-remarks"
              rows={4}
              value={remarks}
              onChange={(e) => {
                setRemarks(e.target.value);
                setError("");
              }}
              aria-invalid={Boolean(error)}
              className={inputClass(error)}
              placeholder="e.g. The bin was cleared once but garbage has piled up again since Monday."
            />
            <FieldMessage id="reopen-remarks" error={error} />
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button type="submit" disabled={submitting}>
                {submitting ? "Saving…" : "Submit reopening request"}
              </Button>
              <Button
                variant="secondary"
                disabled={submitting}
                onClick={() => {
                  setMode("review");
                  setError("");
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        )}
        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
        <DemoNote>Your answer updates this page only for the current session.</DemoNote>
      </div>
    </section>
  );
}

export function ResolutionEvidence({ resolution }) {
  return (
    <div className="space-y-4">
      <div>
        <p className="eyebrow text-muted-foreground">
          Resolution notes · {formatDateTime(resolution.date)}
        </p>
        <p className="mt-2">{resolution.notes}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {[
          ["Before", resolution.beforeImages],
          ["After", resolution.afterImages],
        ].map(([label, images]) => (
          <figure key={label}>
            {images.map((src) => (
              <img
                key={src}
                src={src}
                alt={`${label} the work`}
                className="aspect-[4/3] w-full rounded-sm object-cover"
              />
            ))}
            <figcaption className="caption mt-2">{label} photograph</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}

// Rating and comment after the citizen confirms the fix.
export function FeedbackForm({ grievance }) {
  const { submitFeedback } = useCitizenPortal();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (grievance.feedback) {
    return (
      <div className="rounded-sm border border-border bg-sage/40 p-5">
        <p className="eyebrow">Your feedback</p>
        <p className="mt-2 text-lg" aria-label={`${grievance.feedback.rating} out of 5`}>
          {"★".repeat(grievance.feedback.rating)}
          {"☆".repeat(5 - grievance.feedback.rating)}
        </p>
        {grievance.feedback.comment && (
          <p className="mt-1 text-charcoal/80">"{grievance.feedback.comment}"</p>
        )}
      </div>
    );
  }

  async function submit(event) {
    event.preventDefault();
    if (!rating) return setError("Please choose a rating from 1 to 5.");
    setSubmitting(true);
    setError("");
    try {
      await submitFeedback(grievance.id, { rating, comment: comment.trim() });
    } catch (submitError) {
      setError(submitError?.message || "Feedback could not be saved. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      className="space-y-4 rounded-sm border border-border bg-card p-5"
    >
      <div>
        <p className="eyebrow">Grievance closed</p>
        <h2 className="mt-1 text-2xl">Thank you for confirming.</h2>
        <p className="mt-1 text-charcoal/75">How satisfied are you with the resolution?</p>
      </div>
      <fieldset>
        <legend className="sr-only">Rating</legend>
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              aria-label={`${value} out of 5`}
              aria-pressed={rating === value}
              onClick={() => {
                setRating(value);
                setError("");
              }}
              className={`h-11 w-11 rounded-sm border text-lg ${value <= rating ? "border-charcoal bg-chartreuse" : "border-border hover:border-charcoal"}`}
            >
              ★
            </button>
          ))}
        </div>
        <FieldMessage id="rating" error={error} />
      </fieldset>
      <label htmlFor="feedback-comment" className="eyebrow block text-charcoal/80">
        Comments (optional)
      </label>
      <textarea
        id="feedback-comment"
        rows={3}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        className={inputClass(false)}
      />
      <Button type="submit" disabled={submitting}>
        {submitting ? "Saving…" : "Submit feedback"}
      </Button>
    </form>
  );
}
