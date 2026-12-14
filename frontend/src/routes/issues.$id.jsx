import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Container } from "@/components/common/Container";
import { Button } from "@/components/common/Button";
import { StatusBadge } from "@/components/issues/StatusBadge";
import { getCategory } from "@/data/categories";
import { formatDate, getIssueById } from "@/data/issues";

export const Route = createFileRoute("/issues/$id")({
  loader: ({ params }) => {
    const issue = getIssueById(params.id);
    if (!issue) throw notFound();
    return issue;
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.title} (${loaderData.id}) — Urban Affairs` },
          { name: "description", content: loaderData.description.slice(0, 155) },
          { property: "og:title", content: loaderData.title },
          { property: "og:description", content: loaderData.description.slice(0, 155) },
          { property: "og:type", content: "article" },
          { name: "twitter:card", content: "summary_large_image" },
        ]
      : [{ title: "Grievance not found — Urban Affairs" }, { name: "robots", content: "noindex" }],
  }),
  component: IssueDetailPage,
  notFoundComponent: IssueNotFound,
  errorComponent: IssueNotFound,
});

function IssueDetailPage() {
  const issue = Route.useLoaderData();
  const category = getCategory(issue.category);
  const [leadImage, ...moreImages] = issue.images;

  return (
    <Container className="pb-24 pt-10 lg:pt-14">
      <Link
        to="/explore-issues"
        className="inline-flex items-center gap-2 text-base font-semibold hover:underline"
      >
        <ArrowLeft className="h-4 w-4" /> All issues
      </Link>

      <div className="eyebrow mt-6 flex flex-wrap justify-between gap-2 border-y border-charcoal py-3 text-charcoal/80">
        <span>{category?.name}</span>
        <span className="font-mono normal-case tracking-normal">{issue.id}</span>
      </div>

      <div className="grid gap-12 py-12 lg:grid-cols-[1.6fr_1fr] lg:gap-16">
        <article>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl">{issue.title}</h1>
          <figure className="mt-10">
            <img
              src={leadImage}
              alt={issue.title}
              width={1200}
              height={912}
              className="aspect-[3/2] w-full object-cover"
            />
            <figcaption className="caption mt-4">
              <em className="font-serif text-charcoal">
                {issue.locality}, {issue.city}.
              </em>{" "}
              Photograph submitted with the report.
            </figcaption>
          </figure>
          <p className="mt-10 font-serif text-2xl leading-snug">{issue.description}</p>
          {moreImages.length > 0 && (
            <div className="mt-10 grid gap-6 sm:grid-cols-2">
              {moreImages.map((image) => (
                <img
                  key={image}
                  src={image}
                  alt={`Additional photograph for ${issue.id}`}
                  width={1200}
                  height={912}
                  loading="lazy"
                  className="aspect-[3/2] w-full object-cover"
                />
              ))}
            </div>
          )}
        </article>

        <aside className="lg:border-l lg:border-border lg:pl-12">
          <dl className="divide-y divide-border border-y border-charcoal">
            <Fact label="Current status">
              <StatusBadge status={issue.status} className="text-base" />
            </Fact>
            <Fact label="Location">
              {issue.locality}, {issue.city}
            </Fact>
            <Fact label="Category">{category?.name}</Fact>
            <Fact label="Department">{issue.department}</Fact>
            <Fact label="Priority">{issue.priority}</Fact>
            <Fact label="Submitted">{formatDate(issue.submittedOn)}</Fact>
          </dl>

          <h2 className="mt-12 text-3xl">Status timeline</h2>
          {/* Vertical line joins each status marker, oldest first */}
          <ol className="relative mt-6 border-l border-charcoal/30 pl-7">
            {issue.timeline.map((entry) => (
              <li key={entry.status + entry.date} className="relative pb-8 last:pb-0">
                <span className="absolute -left-[33px] top-1.5 h-2.5 w-2.5 rotate-45 bg-charcoal" />
                <p className="eyebrow text-muted-foreground">{formatDate(entry.date)}</p>
                <p className="mt-1 font-serif text-xl">{entry.status}</p>
                <p className="mt-1 text-base text-charcoal/75">{entry.note}</p>
              </li>
            ))}
          </ol>
          <p className="mt-10 text-sm text-muted-foreground">
            The identity and contact details of the citizen who reported this issue are kept
            private.
          </p>
        </aside>
      </div>
    </Container>
  );
}

function Fact({ label, children }) {
  return (
    <div className="grid grid-cols-[8rem_1fr] gap-4 py-3.5">
      <dt className="eyebrow pt-0.5 text-muted-foreground">{label}</dt>
      <dd className="text-base">{children}</dd>
    </div>
  );
}

function IssueNotFound() {
  return (
    <Container className="py-24 text-center">
      <h1 className="text-5xl">We couldn't find that grievance.</h1>
      <p className="mt-4 text-lg text-charcoal/75">
        Check the reference number, or browse all public issues.
      </p>
      <Button to="/explore-issues" className="mt-8">
        Explore Issues
      </Button>
    </Container>
  );
}
