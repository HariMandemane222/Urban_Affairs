import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/common/Button";
import { inputClass } from "@/components/forms/TextField";
import { useCitizenPortal } from "@/components/portal/CitizenPortalContext";
import { GrievanceTable, Panel, PortalHeading } from "@/components/portal/PortalUI";
import { PORTAL_CATEGORIES, STATUS_TABS, STATUS_TAB_OF } from "@/data/citizenPortal";

// Filters live in the URL (?q=&category=&status=&sort=) so a filtered list can be bookmarked.
const text = (value, fallback = "") => (typeof value === "string" ? value : fallback);

export const Route = createFileRoute("/citizen/grievances/")({
  validateSearch: (search) => ({
    q: text(search["q"]),
    category: text(search["category"], "all"),
    status: text(search["status"], "All"),
    sort: search["sort"] === "oldest" ? "oldest" : "newest",
  }),
  head: () => ({ meta: [{ title: "My Grievances — Citizen portal · Urban Affairs" }] }),
  component: MyGrievancesPage,
});

function MyGrievancesPage() {
  const { grievances } = useCitizenPortal();
  const { q, category, status, sort } = Route.useSearch();
  const navigate = Route.useNavigate();
  const setFilter = (change) =>
    navigate({ to: ".", search: (prev) => ({ ...prev, ...change }), replace: true });

  const query = q.trim().toLowerCase();
  const filtered = grievances
    .filter(
      (g) => !query || g.id.toLowerCase().includes(query) || g.title.toLowerCase().includes(query),
    )
    .filter((g) => category === "all" || g.category === category)
    .filter((g) => status === "All" || STATUS_TAB_OF[g.status] === status)
    .sort((a, b) =>
      sort === "newest"
        ? b.submittedOn.localeCompare(a.submittedOn)
        : a.submittedOn.localeCompare(b.submittedOn),
    );

  const countFor = (tab) =>
    tab === "All"
      ? grievances.length
      : grievances.filter((g) => STATUS_TAB_OF[g.status] === tab).length;

  return (
    <>
      <PortalHeading
        eyebrow="Citizen portal"
        title="My Grievances"
        actions={<Button to="/citizen/report">Report an Issue</Button>}
      >
        Every grievance you've reported, with its current status. Search by reference ID to track a
        specific one.
      </PortalHeading>

      <div
        className="mb-5 flex gap-1 overflow-x-auto border-b border-border"
        role="tablist"
        aria-label="Status"
      >
        {STATUS_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={status === tab}
            onClick={() => setFilter({ status: tab })}
            className={`-mb-px shrink-0 border-b-2 px-4 py-3 text-sm font-semibold ${status === tab ? "border-charcoal text-charcoal" : "border-transparent text-charcoal/60 hover:text-charcoal"}`}
          >
            {tab} <span className="ml-1 text-xs text-muted-foreground">{countFor(tab)}</span>
          </button>
        ))}
      </div>

      <div className="mb-5 grid gap-3 md:grid-cols-[minmax(0,1fr)_14rem_11rem]">
        <label className="sr-only" htmlFor="grievance-search">
          Search by grievance ID or title
        </label>
        <input
          id="grievance-search"
          type="search"
          value={q}
          placeholder="Search by ID (UA-2026-…) or title"
          onChange={(e) => setFilter({ q: e.target.value })}
          className={inputClass(false)}
        />
        <label className="sr-only" htmlFor="grievance-category">
          Category
        </label>
        <select
          id="grievance-category"
          value={category}
          onChange={(e) => setFilter({ category: e.target.value })}
          className={inputClass(false)}
        >
          <option value="all">All categories</option>
          {PORTAL_CATEGORIES.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="grievance-sort">
          Sort by date
        </label>
        <select
          id="grievance-sort"
          value={sort}
          onChange={(e) => setFilter({ sort: e.target.value })}
          className={inputClass(false)}
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select>
      </div>

      <p className="mb-3 text-sm text-muted-foreground">
        {filtered.length} {filtered.length === 1 ? "grievance" : "grievances"}
      </p>
      <Panel>
        <GrievanceTable grievances={filtered} />
      </Panel>
    </>
  );
}
