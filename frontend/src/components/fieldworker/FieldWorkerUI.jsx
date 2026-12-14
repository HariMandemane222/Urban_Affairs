import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, ClipboardList, History, ImagePlus, LayoutGrid, UserRound, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { PortalShell, RoleGate } from "@/components/portal/PortalShell";
import { FieldWorkerProvider, useFieldWorker } from "@/components/fieldworker/FieldWorkerContext";
import { StatusBadge } from "@/components/issues/StatusBadge";
import { PriorityBadge } from "@/components/staff/StaffUI";
import { PHOTO_RULES } from "@/components/portal/grievanceValidation";
import { categoryName, formatDateTime } from "@/data/citizenPortal";
import { remainingLabel } from "@/data/staffPortal";
import { deadlineState } from "@/data/fieldWorker";

const LINKS = [
  { label: "Dashboard", to: "/field-worker/dashboard", icon: LayoutGrid },
  { label: "Assigned Tasks", to: "/field-worker/tasks", icon: ClipboardList },
  { label: "Work History", to: "/field-worker/history", icon: History },
  { label: "Notifications", to: "/field-worker/notifications", icon: Bell },
  { label: "Profile", to: "/field-worker/profile", icon: UserRound },
];

export function FieldWorkerLayout() {
  return (
    <RoleGate role="field_worker">
      <FieldWorkerProvider>
        <Shell />
      </FieldWorkerProvider>
    </RoleGate>
  );
}

function Shell() {
  const { unreadCount, apiError } = useFieldWorker();
  return (
    <PortalShell
      portalLabel="Field Worker"
      links={LINKS}
      notificationsTo="/field-worker/notifications"
      unreadCount={unreadCount}
      apiError={apiError}
    />
  );
}

const DEADLINE_STYLES = {
  overdue: "bg-destructive text-ivory",
  approaching: "bg-chartreuse",
  on_track: "bg-sage",
  done: "bg-muted",
};
const DEADLINE_LABELS = {
  overdue: "Overdue",
  approaching: "Due soon",
  on_track: "On track",
  done: "",
};

// Deadline with a time-left/overdue label measured from the fixed demo clock
export function DeadlineBadge({ task }) {
  const state = deadlineState(task);
  if (state === "done")
    return <span className="text-sm text-muted-foreground">{formatDateTime(task.deadline)}</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-sm">
      <span className={cn("rounded-sm px-2 py-0.5 text-xs font-semibold", DEADLINE_STYLES[state])}>
        {DEADLINE_LABELS[state]}
      </span>
      <span>{remainingLabel(task.deadline)}</span>
    </span>
  );
}

// Task list as tappable cards on phones and a table on wide screens
export function TaskList({ tasks, empty = "No tasks match these filters." }) {
  if (tasks.length === 0)
    return <p className="px-5 py-10 text-center text-muted-foreground">{empty}</p>;
  return (
    <>
      <ul className="divide-y divide-border lg:hidden">
        {tasks.map((t) => (
          <li key={t.id}>
            <Link
              to="/field-worker/tasks/$id"
              params={{ id: t.id }}
              className="block px-5 py-4 hover:bg-sage/15"
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span className="font-semibold text-charcoal">{t.id}</span>
                <span>{t.grievanceId}</span>
                <PriorityBadge priority={t.priority} />
              </div>
              <p className="mt-1.5 font-semibold">{t.title}</p>
              <p className="mt-1 text-sm text-charcoal/70">
                {t.locality} · {categoryName(t.category)} · assigned {formatDateTime(t.assignedOn)}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                <StatusBadge status={t.status} />
                <DeadlineBadge task={t} />
              </div>
              <span className="mt-3 inline-block text-sm font-semibold underline underline-offset-4">
                View Task
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              {[
                "Task",
                "Issue",
                "Category",
                "Location",
                "Assigned",
                "Deadline",
                "Priority",
                "Status",
                "",
              ].map((h) => (
                <th key={h} className="px-4 py-3 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {tasks.map((t) => (
              <tr key={t.id} className="align-top">
                <td className="px-4 py-3">
                  <span className="font-semibold">{t.id}</span>
                  <br />
                  <span className="text-xs text-muted-foreground">{t.grievanceId}</span>
                </td>
                <td className="max-w-[16rem] px-4 py-3">{t.title}</td>
                <td className="px-4 py-3">{categoryName(t.category)}</td>
                <td className="px-4 py-3">{t.locality}</td>
                <td className="whitespace-nowrap px-4 py-3">{formatDateTime(t.assignedOn)}</td>
                <td className="px-4 py-3">
                  <DeadlineBadge task={t} />
                </td>
                <td className="px-4 py-3">
                  <PriorityBadge priority={t.priority} />
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={t.status} />
                </td>
                <td className="px-4 py-3">
                  <Link
                    to="/field-worker/tasks/$id"
                    params={{ id: t.id }}
                    className="whitespace-nowrap font-semibold underline underline-offset-4"
                  >
                    View Task
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

// Grid of photographs; pass onRemove to show remove buttons
export function PhotoGrid({ photos, onRemove, label }) {
  if (photos.length === 0) return <p className="text-sm text-muted-foreground">No photographs.</p>;
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label={label}>
      {photos.map((p) => (
        <li key={p.url + p.name} className="relative">
          <img
            src={p.url}
            alt={p.name}
            loading="lazy"
            className="aspect-square w-full rounded-sm object-cover"
          />
          {onRemove && (
            <button
              type="button"
              onClick={() => onRemove(p)}
              aria-label={`Remove ${p.name}`}
              className="absolute right-2 top-2 rounded-sm bg-charcoal p-1.5 text-ivory"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <p className="caption mt-1 truncate">{p.name}</p>
        </li>
      ))}
    </ul>
  );
}

// File picker with type/size/count checks and local previews (URL.createObjectURL — nothing is uploaded)
export function PhotoUploader({ id, label, photos, onChange, error }) {
  const [problems, setProblems] = useState([]);
  function addFiles(fileList) {
    const issues = [];
    const added = [];
    for (const file of Array.from(fileList)) {
      if (!PHOTO_RULES.types.includes(file.type))
        issues.push(`${file.name}: only JPG, PNG or WebP images are accepted.`);
      else if (file.size > PHOTO_RULES.maxBytes) issues.push(`${file.name}: larger than 5 MB.`);
      else if (photos.length + added.length >= PHOTO_RULES.maxFiles)
        issues.push(`${file.name}: up to ${PHOTO_RULES.maxFiles} photographs allowed.`);
      else added.push({ file, name: file.name, url: URL.createObjectURL(file) });
    }
    setProblems(issues);
    onChange([...photos, ...added]);
  }
  const remove = (p) => {
    URL.revokeObjectURL(p.url);
    onChange(photos.filter((x) => x !== p));
  };
  return (
    <div className="space-y-3">
      <label
        htmlFor={id}
        className={cn(
          "flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-sm border border-dashed bg-ivory px-4 py-6 text-center hover:border-charcoal",
          error ? "border-destructive" : "border-charcoal/40",
        )}
      >
        <ImagePlus className="h-6 w-6" />
        <span className="font-semibold">{label}</span>
        <span className="text-sm text-muted-foreground">
          JPG, PNG or WebP · up to 5 MB each · max {PHOTO_RULES.maxFiles}
        </span>
        <input
          id={id}
          type="file"
          accept={PHOTO_RULES.types.join(",")}
          multiple
          capture="environment"
          className="sr-only"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </label>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {problems.length > 0 && (
        <ul className="space-y-1 text-sm text-destructive" role="alert">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}
      {photos.length > 0 && (
        <PhotoGrid photos={photos} onRemove={remove} label={`${label} previews`} />
      )}
    </div>
  );
}

// Modal confirmation for important actions. `children` can hold extra fields (e.g. a reason).
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  onConfirm,
  onCancel,
  confirmDisabled = false,
}) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    ref.current?.focus();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-charcoal/50 sm:items-center sm:p-6">
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-lg rounded-t-sm border-t-4 border-charcoal bg-ivory p-6 outline-hidden sm:rounded-sm"
      >
        <h2 className="text-2xl">{title}</h2>
        <div className="mt-3 space-y-4 text-charcoal/85">{children}</div>
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-sm border border-charcoal px-5 py-3 text-sm font-semibold"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={confirmDisabled}
            className="rounded-sm bg-charcoal px-5 py-3 text-sm font-semibold text-ivory disabled:opacity-40"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

const OUTCOME = {
  pending: ["Awaiting officer verification", "bg-chartreuse"],
  approved: ["Approved by officer", "bg-sage"],
  rework: ["Rework requested", "bg-rose"],
};

// Every submission for a task, oldest first; earlier submissions are never overwritten
export function SubmissionHistory({ submissions }) {
  if (submissions.length === 0)
    return <p className="px-5 py-6 text-sm text-muted-foreground">No resolution submitted yet.</p>;
  return (
    <ol className="divide-y divide-border">
      {submissions.map((s, i) => (
        <li key={s.id} className="space-y-3 px-5 py-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold">Submission {i + 1}</span>
            <span className="text-sm text-muted-foreground">{formatDateTime(s.date)}</span>
            <span
              className={cn("rounded-sm px-2 py-0.5 text-xs font-semibold", OUTCOME[s.outcome][1])}
            >
              {OUTCOME[s.outcome][0]}
            </span>
          </div>
          <p className="text-sm">
            <strong>Work performed:</strong> {s.workPerformed}
          </p>
          <p className="text-sm">
            <strong>Resolution:</strong> {s.resolution}
          </p>
          <PhotoGrid photos={s.afterPhotos} label={`Submission ${i + 1} after photographs`} />
          {s.officerRemarks && (
            <p className="border-l-2 border-charcoal pl-3 text-sm">
              <strong>Officer remarks:</strong> {s.officerRemarks}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}

// Shown when the officer sent the latest submission back
export function ReworkNotice({ task }) {
  const last = task.submissions.at(-1);
  if (!last || last.outcome !== "rework") return null;
  return (
    <section
      className="rounded-sm border-l-4 border-destructive bg-rose/40 p-5"
      aria-label="Rework request"
    >
      <p className="eyebrow text-charcoal/80">
        Rework requested · {formatDateTime(last.reviewedOn)} · {task.officer}
      </p>
      <dl className="mt-3 space-y-2 text-sm">
        <div>
          <dt className="font-semibold">Why the evidence was not accepted</dt>
          <dd>{last.reason}</dd>
        </div>
        <div>
          <dt className="font-semibold">Officer remarks</dt>
          <dd>{last.officerRemarks}</dd>
        </div>
        <div>
          <dt className="font-semibold">Required corrective action</dt>
          <dd>{last.correctiveAction}</dd>
        </div>
      </dl>
    </section>
  );
}
