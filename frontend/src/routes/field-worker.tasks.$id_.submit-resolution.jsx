import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/common/Button";
import { TextField } from "@/components/forms/TextField";
import { DemoNote, Panel, PortalHeading } from "@/components/portal/PortalUI";
import { useFieldWorker } from "@/components/fieldworker/FieldWorkerContext";
import {
  ConfirmDialog,
  PhotoGrid,
  PhotoUploader,
  ReworkNotice,
} from "@/components/fieldworker/FieldWorkerUI";
import { categoryName } from "@/data/citizenPortal";
import { canDo, validateResolution } from "@/data/fieldWorker";

// Separate page (not nested in the task detail layout): /field-worker/tasks/:id/submit-resolution
export const Route = createFileRoute("/field-worker/tasks/$id_/submit-resolution")({
  head: ({ params }) => ({
    meta: [
      { title: `Submit resolution ${params.id} — Field Worker · Urban Affairs` },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SubmitResolution,
});

const NEXT_STEPS = [
  "Submitted for Verification",
  "Officer verification",
  "Citizen confirms the fix",
  "Grievance closed",
];

function SubmitResolution() {
  const { id } = Route.useParams();
  const { getTask, getDraft, saveDraft, submitResolution, apiEnabled } = useFieldWorker();
  const task = getTask(id);
  const [step, setStep] = useState("evidence"); // evidence → review → done
  const [errors, setErrors] = useState({});
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  if (!task)
    return (
      <p className="py-16 text-center">
        Task {id} was not found.{" "}
        <Link to="/field-worker/tasks" className="underline">
          Back to tasks
        </Link>
      </p>
    );

  if (step === "done") {
    return (
      <div className="mx-auto max-w-2xl space-y-6 py-6">
        <CheckCircle2 className="h-10 w-10" />
        <h1 className="text-4xl">
          Submitted for <em className="font-normal">verification.</em>
        </h1>
        <p className="text-lg text-charcoal/80">
          Your evidence for {task.id} has been sent to {task.officer}. The grievance is{" "}
          <strong>not resolved yet</strong>: the officer reviews your evidence, then the citizen is
          asked to confirm the fix.
        </p>
        <ol className="grid gap-px overflow-hidden rounded-sm border border-border bg-border sm:grid-cols-4">
          {NEXT_STEPS.map((s, i) => (
            <li
              key={s}
              className={`bg-card p-4 text-sm ${i === 0 ? "border-t-4 border-charcoal font-semibold" : i === 1 ? "border-t-4 border-chartreuse" : "border-t-4 border-transparent text-muted-foreground"}`}
            >
              <span className="eyebrow block text-[0.7rem]">
                Step {i + 1}
                {i === 1 ? " · next" : ""}
              </span>
              {s}
            </li>
          ))}
        </ol>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button to="/field-worker/tasks/$id" params={{ id: task.id }}>
            Track verification
          </Button>
          <Button variant="secondary" to="/field-worker/tasks">
            Back to Assigned Tasks
          </Button>
        </div>
        <DemoNote>
          {apiEnabled
            ? "Photographs and resolution details will be uploaded to the database for officer verification."
            : "Backend unavailable: photographs are previews held in this browser tab only."}
        </DemoNote>
      </div>
    );
  }

  if (!canDo(task, "submit")) {
    return (
      <div className="py-16 text-center">
        <h1 className="text-3xl">Resolution can't be submitted now</h1>
        <p className="mt-3 text-charcoal/75">
          {task.id} is “{task.status}”. Start or resume work on the task before submitting evidence.
        </p>
        <Button className="mt-6" to="/field-worker/tasks/$id" params={{ id: task.id }}>
          Open task
        </Button>
      </div>
    );
  }

  const draft = getDraft(task.id);
  const set = (change) => saveDraft(task.id, { ...draft, ...change });
  const inspectionPhotos = task.progress
    .filter((p) => p.type === "inspection")
    .flatMap((p) => p.photos);
  const beforePhotos = [...task.images, ...inspectionPhotos, ...draft.inspectionPhotos];
  const field = (key) => ({
    id: key,
    value: draft[key],
    error: errors[key],
    onChange: (e) => set({ [key]: e.target.value }),
  });

  function toReview(event) {
    event.preventDefault();
    const found = validateResolution(draft);
    setErrors(found);
    if (Object.keys(found).length === 0) {
      setStep("review");
      window.scrollTo(0, 0);
    }
  }

  return (
    <>
      <Link
        to="/field-worker/tasks/$id"
        params={{ id: task.id }}
        className="text-sm text-muted-foreground hover:text-charcoal"
      >
        ← Task {task.id}
      </Link>
      <PortalHeading
        eyebrow={`Step ${step === "evidence" ? 1 : 2} of 2 · ${task.grievanceId}`}
        title={step === "evidence" ? "Resolution evidence" : "Review and submit"}
      >
        {task.title} · {task.address}
      </PortalHeading>
      <div className="space-y-6">
        <ReworkNotice task={task} />
        {step === "evidence" ? (
          <form onSubmit={toReview} noValidate className="space-y-6">
            <Panel title="Before photographs">
              <div className="space-y-4 px-5 py-5">
                <p className="text-sm text-charcoal/75">
                  Citizen and inspection photographs already on the task:
                </p>
                <PhotoGrid
                  photos={[...task.images, ...inspectionPhotos]}
                  label="Existing before photographs"
                />
                <PhotoUploader
                  id="inspection-photos"
                  label="Add inspection photographs"
                  photos={draft.inspectionPhotos}
                  onChange={(p) => set({ inspectionPhotos: p })}
                />
              </div>
            </Panel>
            <Panel title="After photographs (required)">
              <div className="px-5 py-5">
                <PhotoUploader
                  id="after-photos"
                  label="Add after photographs"
                  photos={draft.afterPhotos}
                  onChange={(p) => set({ afterPhotos: p })}
                  error={errors.afterPhotos}
                />
              </div>
            </Panel>
            <Panel title="Work details">
              <div className="grid gap-5 px-5 py-5 sm:grid-cols-2">
                <TextField
                  as="textarea"
                  rows={3}
                  label="Work performed"
                  className="sm:col-span-2"
                  {...field("workPerformed")}
                />
                <TextField
                  as="textarea"
                  rows={3}
                  label="Resolution description"
                  className="sm:col-span-2"
                  {...field("resolution")}
                />
                <TextField label="Materials or actions used (optional)" {...field("materials")} />
                <TextField type="date" label="Completion date" {...field("completionDate")} />
                <TextField
                  as="textarea"
                  rows={2}
                  label="Additional remarks (optional)"
                  className="sm:col-span-2"
                  {...field("remarks")}
                />
              </div>
            </Panel>
            <button
              type="submit"
              className="w-full rounded-sm bg-charcoal px-6 py-3.5 text-sm font-semibold text-ivory sm:w-auto"
            >
              Review submission
            </button>
          </form>
        ) : (
          <>
            <Panel title="Original grievance">
              <div className="space-y-2 px-5 py-5 text-sm">
                <p>
                  <strong>{task.grievanceId}</strong> · {categoryName(task.category)} ·{" "}
                  {task.priority} priority
                </p>
                <p>{task.description}</p>
              </div>
            </Panel>
            <div className="grid gap-6 lg:grid-cols-2">
              <Panel title="Before">
                <div className="px-5 py-5">
                  <PhotoGrid photos={beforePhotos} label="Before photographs" />
                </div>
              </Panel>
              <Panel title="After">
                <div className="px-5 py-5">
                  <PhotoGrid photos={draft.afterPhotos} label="After photographs" />
                </div>
              </Panel>
            </div>
            <Panel title="Resolution notes">
              <dl className="divide-y divide-border px-5 text-sm">
                {[
                  ["Work performed", draft.workPerformed],
                  ["Resolution", draft.resolution],
                  ["Materials / actions", draft.materials || "—"],
                  ["Completion date", draft.completionDate],
                  ["Remarks", draft.remarks || "—"],
                ].map(([k, v]) => (
                  <div key={k} className="grid gap-1 py-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
                    <dt className="eyebrow text-[0.7rem] text-muted-foreground">{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            </Panel>
            <DemoNote>
              Submitting does not resolve or close the grievance. The officer must approve your
              evidence, then the citizen confirms the fix.
            </DemoNote>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button onClick={() => setConfirming(true)}>Submit for officer verification</Button>
              <Button variant="secondary" onClick={() => setStep("evidence")}>
                Edit evidence
              </Button>
            </div>
            {submitError && (
              <p className="text-sm text-destructive" role="alert">
                {submitError}
              </p>
            )}
          </>
        )}
      </div>
      <ConfirmDialog
        open={confirming}
        title="Submit this resolution?"
        confirmLabel={submitting ? "Submitting…" : "Confirm submission"}
        onCancel={() => setConfirming(false)}
        confirmDisabled={submitting}
        onConfirm={async () => {
          setSubmitting(true);
          setSubmitError("");
          try {
            await submitResolution(task.id, beforePhotos);
            setConfirming(false);
            setStep("done");
          } catch (error) {
            setConfirming(false);
            setSubmitError(error?.message || "Resolution submission failed. Please try again.");
          } finally {
            setSubmitting(false);
          }
        }}
      >
        <p>
          {task.officer} will review your before and after photographs. You won't be able to edit
          this submission afterwards.
        </p>
      </ConfirmDialog>
    </>
  );
}
