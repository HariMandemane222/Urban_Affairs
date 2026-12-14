import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Crosshair, ImagePlus, MapPin, X } from "lucide-react";
import { Button } from "@/components/common/Button";
import { TextField } from "@/components/forms/TextField";
import { StatusBadge } from "@/components/issues/StatusBadge";
import { useCitizenPortal } from "@/components/portal/CitizenPortalContext";
import { DemoNote, Panel } from "@/components/portal/PortalUI";
import { validate } from "@/auth/validation";
import {
  PHOTO_RULES,
  issueStepSchema,
  locationStepSchema,
} from "@/components/portal/grievanceValidation";
import {
  PORTAL_CATEGORIES,
  SERVICE_CITIES,
  categoryName,
  findPossibleDuplicates,
  formatDateTime,
  nextGrievanceId,
} from "@/data/citizenPortal";

const STEPS = ["Issue information", "Photographs", "Location", "Review and submit"];
const EMPTY_FORM = {
  title: "",
  category: "",
  description: "",
  urgency: "",
  photos: [],
  city: "",
  locality: "",
  address: "",
  latitude: "",
  longitude: "",
};

export function ReportWizard() {
  const { grievances, addGrievance, apiEnabled } = useCitizenPortal();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [matches, setMatches] = useState(null); // possible duplicates waiting for a decision
  const [result, setResult] = useState(null); // { outcome, grievance?, reason? }
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const update = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  // Validate the current step before moving on
  function next() {
    const schema = step === 0 ? issueStepSchema : step === 2 ? locationStepSchema : null;
    const stepErrors = schema ? (validate(schema, form).errors ?? {}) : {};
    setErrors(stepErrors);
    if (Object.keys(stepErrors).length === 0) setStep(step + 1);
  }

  function buildGrievance(extra) {
    const now = new Date().toISOString();
    const coordinates =
      form.latitude && form.longitude ? `${form.latitude}, ${form.longitude}` : null;
    return {
      id: nextGrievanceId(grievances),
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category,
      city: form.city,
      locality: form.locality.trim(),
      address: form.address.trim(),
      coordinates,
      submittedOn: now,
      status: "Pending",
      citizenUrgency: form.urgency || "medium",
      department: "Awaiting routing",
      photos: form.photos,
      images: form.photos.map((photo) => photo.url),
      timeline: [
        {
          stage: "submitted",
          date: now,
          note: `Report received with ${form.photos.length} photograph${form.photos.length === 1 ? "" : "s"}.`,
        },
      ],
      ...extra,
    };
  }

  async function accept() {
    if (submitting) return;
    const grievance = buildGrievance();
    setSubmitting(true);
    setSubmitError("");
    try {
      const saved = await addGrievance(grievance);
      setMatches(null);
      setSubmitError("");
      setResult({ outcome: "accepted", grievance: saved });
    } catch (error) {
      setSubmitError(error.message ?? "The grievance could not be submitted.");
    } finally {
      setSubmitting(false);
    }
  }

  function linkTo(match) {
    if (apiEnabled) {
      accept();
      return;
    }
    const grievance = buildGrievance({
      status: "Linked",
      linkedTo: match.id,
      department: `Handled with ${match.id}`,
    });
    grievance.timeline.push({
      stage: "linked",
      date: grievance.submittedOn,
      note: `Attached to ${match.id} as supporting evidence.`,
    });
    addGrievance(grievance);
    setMatches(null);
    setResult({ outcome: "linked", grievance, match });
  }

  // DEMO submission: an out-of-area city shows the rejected outcome, otherwise sample
  // data is checked for possible duplicates before the report is accepted.
  function submit() {
    if (!SERVICE_CITIES.includes(form.city)) {
      setResult({
        outcome: "rejected",
        reason: `${form.city === "other" ? "This location" : form.city} is outside the cities covered by Urban Affairs, so the report can't be routed to a municipal department.`,
      });
      return;
    }
    const found = findPossibleDuplicates(form, grievances);
    if (found.length) setMatches(found);
    else accept();
  }

  function startOver() {
    setForm(EMPTY_FORM);
    setStep(0);
    setResult(null);
    setMatches(null);
    setErrors({});
    setSubmitError("");
  }

  if (result)
    return (
      <Outcome
        result={result}
        apiEnabled={apiEnabled}
        onStartOver={startOver}
        onEditLocation={() => {
          setResult(null);
          setStep(2);
        }}
      />
    );
  if (matches)
    return (
      <DuplicateCheck
        matches={matches}
        onLink={linkTo}
        onContinue={() => accept()}
        onBack={() => setMatches(null)}
        error={submitError}
        submitting={submitting}
      />
    );

  return (
    <div className="grid gap-8 xl:grid-cols-[14rem_minmax(0,1fr)]">
      {submitError && (
        <p role="alert" className="border-l-4 border-destructive bg-card p-4 xl:col-span-2">
          {submitError}
        </p>
      )}
      <ol className="flex gap-2 overflow-x-auto xl:flex-col" aria-label="Steps">
        {STEPS.map((label, index) => (
          <li
            key={label}
            aria-current={index === step ? "step" : undefined}
            className={`flex shrink-0 items-center gap-3 border-t-2 pt-2 text-sm xl:border-l-2 xl:border-t-0 xl:pl-3 xl:pt-0 ${index === step ? "border-charcoal font-semibold" : index < step ? "border-sage" : "border-border text-muted-foreground"}`}
          >
            <span className="font-serif text-xl">{String(index + 1).padStart(2, "0")}</span> {label}
          </li>
        ))}
      </ol>

      <Panel title={`Step ${step + 1} of 4 · ${STEPS[step]}`}>
        <div className="space-y-6 p-5 sm:p-6">
          {step === 0 && <IssueStep form={form} errors={errors} update={update} />}
          {step === 1 && (
            <PhotoStep photos={form.photos} setPhotos={(photos) => update("photos", photos)} />
          )}
          {step === 2 && <LocationStep form={form} errors={errors} update={update} />}
          {step === 3 && <ReviewStep form={form} goTo={setStep} apiEnabled={apiEnabled} />}

          <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-between">
            {step > 0 ? (
              <Button variant="secondary" onClick={() => setStep(step - 1)}>
                Back
              </Button>
            ) : (
              <span />
            )}
            {step < 3 ? (
              <Button onClick={next}>Continue</Button>
            ) : (
              <Button onClick={submit}>Submit grievance</Button>
            )}
          </div>
        </div>
      </Panel>
    </div>
  );
}

function IssueStep({ form, errors, update }) {
  return (
    <>
      <TextField
        id="title"
        label="Grievance title"
        value={form.title}
        error={errors.title}
        onChange={(e) => update("title", e.target.value)}
        placeholder="e.g. Open manhole on Lane 3, Kothrud"
      />
      <TextField
        id="category"
        label="Category"
        as="select"
        value={form.category}
        error={errors.category}
        onChange={(e) => update("category", e.target.value)}
      >
        <option value="">Choose a category</option>
        {PORTAL_CATEGORIES.map((c) => (
          <option key={c.slug} value={c.slug}>
            {c.name}
          </option>
        ))}
      </TextField>
      <TextField
        id="description"
        label="Detailed description"
        as="textarea"
        rows={5}
        value={form.description}
        error={errors.description}
        hint="What is wrong, since when, and who is affected."
        onChange={(e) => update("description", e.target.value)}
      />
      <fieldset>
        <legend className="eyebrow mb-1 text-charcoal/80">
          How urgent does this feel to you? (optional)
        </legend>
        <p className="mb-3 text-sm text-muted-foreground">
          This is your view of urgency. The department sets the final priority after review.
        </p>
        <div className="flex flex-wrap gap-2">
          {["Low", "Medium", "High"].map((level) => (
            <button
              key={level}
              type="button"
              aria-pressed={form.urgency === level}
              onClick={() => update("urgency", form.urgency === level ? "" : level)}
              className={`rounded-sm border px-4 py-2 text-sm font-semibold ${form.urgency === level ? "border-charcoal bg-charcoal text-ivory" : "border-border hover:border-charcoal"}`}
            >
              {level}
            </button>
          ))}
        </div>
      </fieldset>
    </>
  );
}

function PhotoStep({ photos, setPhotos }) {
  const [problems, setProblems] = useState([]);

  // Check type, size and count, then create local preview URLs
  function addFiles(fileList) {
    const issues = [];
    const added = [];
    for (const file of Array.from(fileList)) {
      if (!PHOTO_RULES.types.includes(file.type))
        issues.push(`${file.name}: only JPG, PNG or WebP images are accepted.`);
      else if (file.size > PHOTO_RULES.maxBytes) issues.push(`${file.name}: larger than 5 MB.`);
      else if (photos.length + added.length >= PHOTO_RULES.maxFiles)
        issues.push(`${file.name}: you can add up to ${PHOTO_RULES.maxFiles} photographs.`);
      else added.push({ file, name: file.name, size: file.size, url: URL.createObjectURL(file) });
    }
    setProblems(issues);
    setPhotos([...photos, ...added]);
  }

  function remove(photo) {
    URL.revokeObjectURL(photo.url);
    setPhotos(photos.filter((p) => p !== photo));
  }

  return (
    <>
      <label
        htmlFor="photos"
        className="flex cursor-pointer flex-col items-center gap-2 rounded-sm border border-dashed border-charcoal/40 bg-ivory px-6 py-10 text-center hover:border-charcoal"
      >
        <ImagePlus className="h-7 w-7" />
        <span className="font-semibold">Add photographs</span>
        <span className="text-sm text-muted-foreground">
          JPG, PNG or WebP · up to 5 MB each · maximum {PHOTO_RULES.maxFiles} photos
        </span>
        <input
          id="photos"
          type="file"
          accept={PHOTO_RULES.types.join(",")}
          multiple
          className="sr-only"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </label>
      {problems.length > 0 && (
        <ul className="space-y-1 text-sm text-destructive" role="alert">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}
      {photos.length > 0 ? (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3" aria-label="Selected photographs">
          {photos.map((photo) => (
            <li key={photo.url} className="relative">
              <img
                src={photo.url}
                alt={photo.name}
                className="aspect-square w-full rounded-sm object-cover"
              />
              <button
                type="button"
                onClick={() => remove(photo)}
                aria-label={`Remove ${photo.name}`}
                className="absolute right-2 top-2 rounded-sm bg-charcoal p-1 text-ivory hover:bg-charcoal/80"
              >
                <X className="h-4 w-4" />
              </button>
              <p className="caption mt-2 truncate">
                {photo.name} · {(photo.size / 1024 / 1024).toFixed(1)} MB
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          Photographs are optional, but they help the department understand the issue faster.
        </p>
      )}
    </>
  );
}

function LocationStep({ form, errors, update }) {
  const [locating, setLocating] = useState(false);
  const [geoMessage, setGeoMessage] = useState("");

  // Browser geolocation, only after the user clicks and the browser grants permission
  function useCurrentLocation() {
    if (!navigator.geolocation)
      return setGeoMessage(
        "Your browser doesn't support location access. Please enter the details manually.",
      );
    setLocating(true);
    setGeoMessage("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        update("latitude", coords.latitude.toFixed(6));
        update("longitude", coords.longitude.toFixed(6));
        setGeoMessage("Coordinates filled from your current location.");
        setLocating(false);
      },
      () => {
        setGeoMessage(
          "Location access was blocked or unavailable. Please enter the details manually.",
        );
        setLocating(false);
      },
      { timeout: 10000 },
    );
  }

  return (
    <>
      <div className="grid gap-6 sm:grid-cols-2">
        <TextField
          id="city"
          label="City"
          as="select"
          value={form.city}
          error={errors.city}
          onChange={(e) => update("city", e.target.value)}
        >
          <option value="">Choose a city</option>
          {SERVICE_CITIES.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
          <option value="other">Other city (not covered)</option>
        </TextField>
        <TextField
          id="locality"
          label="Area / locality"
          value={form.locality}
          error={errors.locality}
          onChange={(e) => update("locality", e.target.value)}
          placeholder="e.g. Kothrud"
        />
      </div>
      <TextField
        id="address"
        label="Complete address"
        as="textarea"
        rows={3}
        value={form.address}
        error={errors.address}
        onChange={(e) => update("address", e.target.value)}
        placeholder="Street, landmark, ward"
      />

      <div className="rounded-sm border border-border">
        <div className="halftone flex min-h-48 flex-col items-center justify-center gap-2 bg-sage/40 px-6 py-10 text-center text-charcoal">
          <MapPin className="h-7 w-7" />
          <p className="font-semibold">Map selection is not connected yet</p>
          <p className="max-w-md text-sm text-charcoal/75">
            A map provider will be added with the backend. For now, use your current location or
            type the coordinates below.
          </p>
        </div>
        <div className="space-y-4 border-t border-border p-4">
          <Button variant="secondary" onClick={useCurrentLocation} disabled={locating}>
            <Crosshair className="h-4 w-4" /> {locating ? "Locating…" : "Use current location"}
          </Button>
          {geoMessage && (
            <p className="text-sm text-charcoal/80" role="status">
              {geoMessage}
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="latitude"
              label="Latitude (optional)"
              inputMode="decimal"
              value={form.latitude}
              error={errors.latitude}
              onChange={(e) => update("latitude", e.target.value)}
              placeholder="18.507400"
            />
            <TextField
              id="longitude"
              label="Longitude (optional)"
              inputMode="decimal"
              value={form.longitude}
              error={errors.longitude}
              onChange={(e) => update("longitude", e.target.value)}
              placeholder="73.807700"
            />
          </div>
        </div>
      </div>
    </>
  );
}

function ReviewStep({ form, goTo, apiEnabled }) {
  const sections = [
    {
      step: 0,
      title: "Issue information",
      rows: [
        ["Title", form.title],
        ["Category", categoryName(form.category)],
        ["Description", form.description],
        ["Your urgency", form.urgency || "Not given"],
      ],
    },
    { step: 1, title: "Photographs", rows: [["Photos", `${form.photos.length} selected`]] },
    {
      step: 2,
      title: "Location",
      rows: [
        ["City", form.city === "other" ? "Other city" : form.city],
        ["Locality", form.locality],
        ["Address", form.address],
        [
          "Coordinates",
          form.latitude && form.longitude ? `${form.latitude}, ${form.longitude}` : "Not provided",
        ],
      ],
    },
  ];
  return (
    <div className="space-y-6">
      {sections.map((section) => (
        <section key={section.title} className="border-b border-border pb-5 last:border-0">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h3 className="font-sans text-base font-semibold tracking-normal">{section.title}</h3>
            <button
              type="button"
              onClick={() => goTo(section.step)}
              className="text-sm font-semibold underline underline-offset-4"
            >
              Edit {section.title.toLowerCase()}
            </button>
          </div>
          <dl className="grid gap-2 text-sm sm:grid-cols-[9rem_minmax(0,1fr)]">
            {section.rows.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="break-words">{value}</dd>
              </div>
            ))}
          </dl>
          {section.step === 1 && form.photos.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {form.photos.map((p) => (
                <img
                  key={p.url}
                  src={p.url}
                  alt={p.name}
                  className="h-16 w-16 rounded-sm object-cover"
                />
              ))}
            </div>
          )}
        </section>
      ))}
      <DemoNote>
        {apiEnabled
          ? "Submitting sends this grievance and its evidence to the Urban Affairs server."
          : "Submitting adds the grievance to this browser session only. Start Django to save it to MySQL."}
      </DemoNote>
    </div>
  );
}

function DuplicateCheck({ matches, onLink, onContinue, onBack, error, submitting }) {
  return (
    <Panel title="Possible matching grievances">
      <div className="space-y-6 p-5 sm:p-6">
        {error && (
          <p role="alert" className="border-l-4 border-destructive bg-rose/40 p-4 text-sm">
            {error}
          </p>
        )}
        <div>
          <h2 className="text-2xl">This may already be reported.</h2>
          <p className="mt-2 max-w-2xl text-charcoal/75">
            We found open grievances in the same category and city. If one of them is your issue,
            link your report to it. Linking keeps your description and photographs as supporting
            evidence; nothing is discarded.
          </p>
        </div>
        <ul className="divide-y divide-border border-y border-border">
          {matches.map((match) => (
            <li
              key={match.id}
              className="flex flex-col gap-3 py-4 md:flex-row md:items-center md:justify-between"
            >
              <div className="min-w-0">
                <p className="font-mono text-xs text-muted-foreground">{match.id}</p>
                <p className="mt-1 font-semibold">{match.title}</p>
                <p className="mt-1 text-sm text-charcoal/75">
                  {match.locality}, {match.city} ·{" "}
                  <StatusBadge status={match.status} className="text-sm" />
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                {match.owned ? (
                  <Link
                    to="/citizen/grievances/$id"
                    params={{ id: match.id }}
                    target="_blank"
                    className="px-3 py-2 text-sm font-semibold underline underline-offset-4"
                  >
                    View existing
                  </Link>
                ) : (
                  <Link
                    to="/issues/$id"
                    params={{ id: match.id }}
                    target="_blank"
                    className="px-3 py-2 text-sm font-semibold underline underline-offset-4"
                  >
                    View existing
                  </Link>
                )}
                <Button onClick={() => onLink(match)} className="px-4 py-2.5">
                  Link my report
                </Button>
              </div>
            </li>
          ))}
        </ul>
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <Button variant="secondary" onClick={onBack}>
            Back to review
          </Button>
          <Button variant="secondary" onClick={onContinue} disabled={submitting}>
            {submitting ? "Submitting…" : "My issue is different — continue reporting"}
          </Button>
        </div>
        <DemoNote>
          Matches come from sample data with the same category and city. Real duplicate detection
          will be handled by the Urban Affairs server.
        </DemoNote>
      </div>
    </Panel>
  );
}

function Outcome({ result, apiEnabled, onStartOver, onEditLocation }) {
  const { outcome, grievance, reason, match } = result;
  const copy = {
    accepted: {
      eyebrow: "New grievance accepted for processing",
      title: "Your grievance has been submitted.",
      tone: "bg-sage",
    },
    linked: {
      eyebrow: "Existing grievance linked",
      title: `Your report was linked to ${match?.id}.`,
      tone: "bg-periwinkle",
    },
    rejected: {
      eyebrow: "Submission rejected",
      title: "We couldn't accept this report.",
      tone: "bg-rose",
    },
  }[outcome];

  return (
    <Panel>
      <div className={`halftone px-6 py-8 ${copy.tone}`}>
        <p className="eyebrow">{copy.eyebrow}</p>
        <h2 className="mt-2 text-3xl sm:text-4xl">{copy.title}</h2>
      </div>
      <div className="space-y-6 p-6">
        {outcome === "rejected" ? (
          <p className="max-w-2xl">{reason} You can edit the location and submit again.</p>
        ) : (
          <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="eyebrow text-muted-foreground">Grievance ID</dt>
              <dd className="mt-1 font-mono text-lg font-semibold">{grievance.id}</dd>
            </div>
            <div>
              <dt className="eyebrow text-muted-foreground">Submitted</dt>
              <dd className="mt-1">{formatDateTime(grievance.submittedOn)}</dd>
            </div>
            <div>
              <dt className="eyebrow text-muted-foreground">Issue</dt>
              <dd className="mt-1">
                {grievance.title} · {categoryName(grievance.category)}
              </dd>
            </div>
            <div>
              <dt className="eyebrow text-muted-foreground">Current status</dt>
              <dd className="mt-1">
                <StatusBadge status={grievance.status} />
              </dd>
            </div>
          </dl>
        )}
        {outcome === "linked" && (
          <p className="max-w-2xl text-charcoal/80">
            Your description and photographs are kept with {match.id}, and you'll be notified as it
            progresses.
          </p>
        )}
        <div className="flex flex-col gap-3 sm:flex-row">
          {outcome === "rejected" && <Button onClick={onEditLocation}>Edit location</Button>}
          {grievance && (
            <Button to="/citizen/grievances/$id" params={{ id: grievance.id }}>
              Track this grievance
            </Button>
          )}
          <Button variant="secondary" onClick={onStartOver}>
            {outcome === "rejected" ? "Start a new report" : "Report another issue"}
          </Button>
        </div>
        <DemoNote>
          {apiEnabled
            ? "This grievance is saved in the Urban Affairs database and can be tracked after reload."
            : "This reference exists only in this browser session and will disappear when you reload."}
        </DemoNote>
      </div>
    </Panel>
  );
}
