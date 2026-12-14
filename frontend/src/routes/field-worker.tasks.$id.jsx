import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { MapPin } from "lucide-react";
import { Button } from "@/components/common/Button";
import { inputClass } from "@/components/forms/TextField";
import { StatusBadge } from "@/components/issues/StatusBadge";
import { DemoNote, Panel } from "@/components/portal/PortalUI";
import { HistoryList, PriorityBadge } from "@/components/staff/StaffUI";
import { useFieldWorker } from "@/components/fieldworker/FieldWorkerContext";
import {
  ConfirmDialog,
  DeadlineBadge,
  PhotoGrid,
  PhotoUploader,
  ReworkNotice,
  SubmissionHistory,
} from "@/components/fieldworker/FieldWorkerUI";
import { categoryName, formatDateTime } from "@/data/citizenPortal";
import { DECLINE_REASONS, PROGRESS_TYPES, canDo } from "@/data/fieldWorker";

export const Route = createFileRoute("/field-worker/tasks/$id")({
  head: ({ params }) => ({
    meta: [
      { title: `${params.id} — Field Worker · Urban Affairs` },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: TaskDetail,
});

function TaskDetail() {
  const { id } = Route.useParams();
  const { getTask, tasksLoaded } = useFieldWorker();
  const task = getTask(id);
  if (!task && !tasksLoaded) {
    return <p className="py-16 text-center text-muted-foreground">Loading task…</p>;
  }
  if (!task) {
    return (
      <div className="py-16 text-center">
        <h1 className="text-3xl">Task not found</h1>
        <p className="mt-3 text-charcoal/75">{id} is not assigned to you, or it doesn't exist.</p>
        <Button className="mt-6" to="/field-worker/tasks">
          Back to Assigned Tasks
        </Button>
      </div>
    );
  }
  const row = (label, value) => (
    <div key={label} className="grid gap-1 py-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
      <dt className="eyebrow text-[0.7rem] text-muted-foreground">{label}</dt>
      <dd>{value}</dd>
    </div>
  );

  return (
    <div className="space-y-6">
      <Link to="/field-worker/tasks" className="text-sm text-muted-foreground hover:text-charcoal">
        ← Assigned Tasks
      </Link>
      <header className="border-b border-border pb-5">
        <p className="eyebrow text-muted-foreground">
          Task {task.id} · Grievance {task.grievanceId}
        </p>
        <h1 className="mt-2 text-3xl sm:text-4xl">{task.title}</h1>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
          <StatusBadge status={task.status} />
          <PriorityBadge priority={task.priority} />
          <DeadlineBadge task={task} />
        </div>
      </header>

      <ReworkNotice task={task} />
      <TaskActions task={task} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Grievance information">
          <div className="space-y-4 px-5 py-5">
            <p>{task.description}</p>
            <dl className="divide-y divide-border">
              {row("Grievance ID", task.grievanceId)}
              {row("Category", categoryName(task.category))}
              {row("Priority", <PriorityBadge priority={task.priority} />)}
              {row("Address", `${task.address}, ${task.locality}, Pune`)}
            </dl>
            <div className="flex items-center gap-3 rounded-sm border border-dashed border-charcoal/40 bg-sage/20 p-4 text-sm">
              <MapPin className="h-5 w-5 shrink-0" />
              <span>
                <strong>{task.coordinates}</strong>
                <br />
                Map preview will appear once a maps service is connected.
              </span>
            </div>
            <h3 className="font-sans text-sm font-semibold">Citizen photographs</h3>
            <PhotoGrid photos={task.images} label="Citizen photographs" />
          </div>
        </Panel>
        <Panel title="Assignment information">
          <dl className="divide-y divide-border px-5 py-2">
            {row("Department", task.department)}
            {row("Assigning officer", task.officer)}
            {row("Assigned on", formatDateTime(task.assignedOn))}
            {row("Deadline", formatDateTime(task.deadline))}
            {row(
              "SLA",
              <span>
                {task.slaHours} h target · <DeadlineBadge task={task} />
              </span>,
            )}
            {row("Work started", task.startedOn ? formatDateTime(task.startedOn) : "Not started")}
            {row("Instructions", task.instructions)}
          </dl>
        </Panel>
      </div>

      <Panel title="Progress updates">
        {task.progress.length === 0 ? (
          <p className="px-5 py-6 text-sm text-muted-foreground">No progress recorded yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {task.progress.map((p, i) => (
              <li key={i} className="space-y-2 px-5 py-4">
                <p className="text-xs text-muted-foreground">
                  <span className="eyebrow text-charcoal/80">{PROGRESS_TYPES[p.type]}</span> ·{" "}
                  {formatDateTime(p.date)}
                </p>
                <p>{p.note}</p>
                {p.photos.length > 0 && (
                  <PhotoGrid photos={p.photos} label="Progress photographs" />
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Resolution submissions">
          <SubmissionHistory submissions={task.submissions} />
        </Panel>
        <Panel title="Task activity">
          <div className="px-5 py-5">
            <HistoryList history={task.history} />
          </div>
        </Panel>
      </div>
    </div>
  );
}

// The controls offered depend on the task's status (see WORKER_ACTIONS).
function TaskActions({ task }) {
  const { accept, decline, start, resume, apiEnabled } = useFieldWorker();
  const [dialog, setDialog] = useState(null); // "accept" | "decline" | "start" | "resume"
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const close = () => {
    setDialog(null);
    setReason("");
    setDetails("");
  };
  const declineText =
    reason === "Other" ? details.trim() : [reason, details.trim()].filter(Boolean).join(" — ");
  const last = task.submissions.at(-1);

  const confirmations = {
    accept: {
      title: "Accept this assignment?",
      label: "Accept Assignment",
      run: () => accept(task.id),
      body: (
        <p>
          You'll be responsible for completing {task.id} by {formatDateTime(task.deadline)}.
        </p>
      ),
    },
    start: {
      title: "Start work now?",
      label: "Start Work",
      run: () => start(task.id),
      body: <p>The start date and time will be recorded on this task and shown to your officer.</p>,
    },
    resume: {
      title: "Resume work?",
      label: "Resume Work",
      run: () => resume(task.id),
      body: (
        <p>
          The task returns to In Progress so you can complete the corrective action and submit new
          evidence. Earlier submissions stay in the history.
        </p>
      ),
    },
  };

  return (
    <Panel title="Actions">
      <div className="space-y-4 px-5 py-5">
        {task.status === "New Assignment" && (
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button onClick={() => setDialog("accept")}>Accept Assignment</Button>
            <Button variant="secondary" onClick={() => setDialog("decline")}>
              Reject Assignment
            </Button>
          </div>
        )}
        {canDo(task, "start") && <Button onClick={() => setDialog("start")}>Start Work</Button>}
        {canDo(task, "resume") && <Button onClick={() => setDialog("resume")}>Resume Work</Button>}
        {canDo(task, "progress") && (
          <>
            <ProgressForm task={task} />
            <div className="border-t border-border pt-4">
              <Button to="/field-worker/tasks/$id/submit-resolution" params={{ id: task.id }}>
                Submit Resolution
              </Button>
            </div>
          </>
        )}
        {task.status === "Submitted for Verification" && (
          <p>
            Submitted {formatDateTime(last.date)}. <strong>Next step: officer verification</strong>{" "}
            by {task.officer}. You can't approve your own resolution — the grievance is not resolved
            until the officer approves and the citizen confirms.
          </p>
        )}
        {task.status === "Verified" && (
          <p>
            {task.officer} approved your evidence on {formatDateTime(last.reviewedOn)}.{" "}
            {task.citizenClosed
              ? "The citizen confirmed the fix and the grievance is closed."
              : "The citizen has been asked to confirm the fix; closure depends on their confirmation."}
          </p>
        )}
        {task.status === "Declined" && (
          <p>
            You declined this assignment ({task.declineReason}). It has been returned to{" "}
            {task.officer} for reassignment.
          </p>
        )}
        {task.status === "Reassigned" && (
          <p>This task was reassigned to another field worker. It is kept here for your records.</p>
        )}
        <DemoNote>
          {apiEnabled
            ? "Actions are recorded in the Urban Affairs database and visible to the assigning officer."
            : "Backend unavailable: actions are currently limited to this browser session's sample data."}
        </DemoNote>
      </div>

      {confirmations[dialog] && (
        <ConfirmDialog
          open
          title={confirmations[dialog].title}
          confirmLabel={confirmations[dialog].label}
          onCancel={close}
          onConfirm={() => {
            confirmations[dialog].run();
            close();
          }}
        >
          {confirmations[dialog].body}
        </ConfirmDialog>
      )}
      <ConfirmDialog
        open={dialog === "decline"}
        title="Reject this assignment?"
        confirmLabel="Reject Assignment"
        onCancel={close}
        confirmDisabled={!reason || declineText.length < 5}
        onConfirm={() => {
          decline(task.id, declineText);
          close();
        }}
      >
        <p>A reason is required. The task goes back to {task.officer} for reassignment.</p>
        <div>
          <label
            htmlFor="decline-reason"
            className="eyebrow mb-1 block text-[0.7rem] text-muted-foreground"
          >
            Reason
          </label>
          <select
            id="decline-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className={inputClass(false)}
          >
            <option value="">Choose a reason</option>
            {DECLINE_REASONS.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor="decline-details"
            className="eyebrow mb-1 block text-[0.7rem] text-muted-foreground"
          >
            Details {reason === "Other" ? "(required)" : "(optional)"}
          </label>
          <textarea
            id="decline-details"
            rows={3}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            className={inputClass(false)}
          />
        </div>
      </ConfirmDialog>
    </Panel>
  );
}

function ProgressForm({ task }) {
  const { addProgress } = useFieldWorker();
  const [type, setType] = useState("progress");
  const [note, setNote] = useState("");
  const [photos, setPhotos] = useState([]);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  function submit(event) {
    event.preventDefault();
    if (note.trim().length < 5) return setError("Write a short note (at least 5 characters).");
    addProgress(task.id, { type, note: note.trim(), photos });
    setNote("");
    setPhotos([]);
    setError("");
    setSaved(true);
  }
  return (
    <form onSubmit={submit} className="space-y-4" aria-label="Update progress">
      <h3 className="font-sans text-base font-semibold">Update Progress</h3>
      <div>
        <label
          htmlFor="progress-type"
          className="eyebrow mb-1 block text-[0.7rem] text-muted-foreground"
        >
          Update type
        </label>
        <select
          id="progress-type"
          value={type}
          onChange={(e) => setType(e.target.value)}
          className={inputClass(false)}
        >
          {Object.entries(PROGRESS_TYPES).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label
          htmlFor="progress-note"
          className="eyebrow mb-1 block text-[0.7rem] text-muted-foreground"
        >
          Note
        </label>
        <textarea
          id="progress-note"
          rows={3}
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            setSaved(false);
          }}
          aria-invalid={Boolean(error)}
          className={inputClass(error)}
        />
        {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
      </div>
      <PhotoUploader
        id="progress-photos"
        label="Add supporting photographs"
        photos={photos}
        onChange={setPhotos}
      />
      <button
        type="submit"
        className="w-full rounded-sm border border-charcoal px-5 py-3 text-sm font-semibold sm:w-auto"
      >
        Save update
      </button>
      {saved && (
        <p role="status" className="text-sm text-charcoal/80">
          Update added to the task record.
        </p>
      )}
    </form>
  );
}
