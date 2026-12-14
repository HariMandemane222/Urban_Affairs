import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { Container } from "@/components/common/Container";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/common/Button";
import { IssueCard } from "@/components/issues/IssueCard";
import { CATEGORIES } from "@/data/categories";
import { CITIES, ISSUES, STATUSES } from "@/data/issues";

const PAGE_SIZE = 6;
const SORTS = { newest: "Newest first", oldest: "Oldest first", title: "Title A–Z" };

// Filters live in the URL (?q=&category=&city=&status=&sort=) so a filtered view can be shared.
function readSearch(search) {
  const text = (key) => (typeof search[key] === "string" ? search[key] : undefined);
  const result = {};
  for (const key of ["q", "category", "city", "status"]) {
    if (text(key)) result[key] = text(key);
  }
  if (text("sort") in SORTS && text("sort") !== "newest") result.sort = text("sort");
  return result;
}

export const Route = createFileRoute("/explore-issues")({
  validateSearch: readSearch,
  head: () => ({
    meta: [
      { title: "Explore Issues — Urban Affairs" },
      {
        name: "description",
        content:
          "Browse public civic grievances reported across Indian cities and follow their status.",
      },
      { property: "og:title", content: "Explore Issues — Urban Affairs" },
      {
        property: "og:description",
        content: "Browse public civic grievances reported across Indian cities.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ExploreIssuesPage,
});

function filterIssues({ q, category, city, status, sort = "newest" }) {
  const query = q?.trim().toLowerCase();
  const matches = ISSUES.filter(
    (issue) =>
      (!query || `${issue.title} ${issue.description}`.toLowerCase().includes(query)) &&
      (!category || issue.category === category) &&
      (!city || issue.city === city) &&
      (!status || issue.status === status),
  );
  return matches.sort((a, b) => {
    if (sort === "title") return a.title.localeCompare(b.title);
    if (sort === "oldest") return a.submittedOn.localeCompare(b.submittedOn);
    return b.submittedOn.localeCompare(a.submittedOn);
  });
}

function ExploreIssuesPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const results = filterIssues(search);

  // Update one filter, dropping it from the URL when cleared.
  const setFilter = (key, value) =>
    navigate({
      to: ".",
      search: (prev) => readSearch({ ...prev, [key]: value || undefined }),
      replace: true,
    });

  return (
    <>
      <PageHeader
        label="Public grievance register"
        title={
          <>
            What the city is <em className="font-normal">talking about.</em>
          </>
        }
        intro="Every report filed on Urban Affairs is listed here, with its current status. Personal details of the people who reported them are never shown."
      />

      <Container className="pb-24">
        <div className="grid gap-4 border-y border-border py-6 md:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
          <label className="relative block">
            <span className="sr-only">Search grievances</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              defaultValue={search.q ?? ""}
              onChange={(event) => setFilter("q", event.target.value)}
              placeholder="Search by title or description"
              className="h-12 w-full rounded-sm border border-input bg-card pl-10 pr-3 text-base outline-hidden focus:border-charcoal"
            />
          </label>
          <FilterSelect
            label="Category"
            plural="categories"
            value={search.category}
            onChange={(v) => setFilter("category", v)}
            options={CATEGORIES.map((c) => [c.slug, c.name])}
          />
          <FilterSelect
            label="Location"
            plural="locations"
            value={search.city}
            onChange={(v) => setFilter("city", v)}
            options={CITIES.map((c) => [c, c])}
          />
          <FilterSelect
            label="Status"
            plural="statuses"
            value={search.status}
            onChange={(v) => setFilter("status", v)}
            options={STATUSES.map((s) => [s, s])}
          />
          <FilterSelect
            label="Sort"
            value={search.sort ?? "newest"}
            onChange={(v) => setFilter("sort", v)}
            options={Object.entries(SORTS)}
            allowAll={false}
          />
        </div>

        <div className="mt-6 flex items-center justify-between text-base">
          <p className="text-charcoal/80" aria-live="polite">
            {results.length} {results.length === 1 ? "grievance" : "grievances"} found
          </p>
          {Object.keys(search).length > 0 && (
            <button
              type="button"
              onClick={() => navigate({ to: ".", search: {} })}
              className="font-semibold underline underline-offset-4"
            >
              Clear filters
            </button>
          )}
        </div>

        {/* Keyed by the filters so "load more" starts again from the first page after a change */}
        <IssueList key={JSON.stringify(search)} issues={results} />
      </Container>
    </>
  );
}

function IssueList({ issues }) {
  const [visible, setVisible] = useState(PAGE_SIZE);
  if (issues.length === 0) {
    return (
      <div className="mt-12 border-t border-charcoal py-16 text-center">
        <h2 className="text-3xl">No grievances match these filters.</h2>
        <p className="mt-3 text-charcoal/75">
          Try a different search term or clear one of the filters.
        </p>
      </div>
    );
  }
  return (
    <>
      <div className="mt-10 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
        {issues.slice(0, visible).map((issue) => (
          <IssueCard key={issue.id} issue={issue} />
        ))}
      </div>
      {visible < issues.length && (
        <div className="mt-16 text-center">
          <Button variant="secondary" onClick={() => setVisible((count) => count + PAGE_SIZE)}>
            Load more ({issues.length - visible} remaining)
          </Button>
        </div>
      )}
    </>
  );
}

function FilterSelect({ label, plural, value, onChange, options, allowAll = true }) {
  return (
    <label className="block">
      <span className="sr-only">{label}</span>
      <select
        aria-label={label}
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value)}
        className="h-12 w-full rounded-sm border border-input bg-card px-3 text-base outline-hidden focus:border-charcoal"
      >
        {allowAll && <option value="">All {plural}</option>}
        {options.map(([optionValue, optionLabel]) => (
          <option key={optionValue} value={optionValue}>
            {optionLabel}
          </option>
        ))}
      </select>
    </label>
  );
}
