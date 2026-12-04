import { createFileRoute, notFound } from "@tanstack/react-router";
import { sectionBySlug } from "@/lib/cc/sections";
import { SectionView } from "@/components/cc/SectionView";

export const Route = createFileRoute("/$section")({
  validateSearch: (s: Record<string, unknown>): { focus?: string } =>
    typeof s["focus"] === "string" && s["focus"].length <= 64 ? { focus: s["focus"] } : {},
  loader: ({ params }) => {
    const s = sectionBySlug(params.section);
    if (!s) throw notFound();
    return { slug: s.slug, title: s.title, summary: s.summary };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.title} — Scale-R Control Centre` },
          { name: "description", content: loaderData.summary },
          { property: "og:title", content: `${loaderData.title} — Scale-R Control Centre` },
          { property: "og:description", content: loaderData.summary },
          { property: "og:type", content: "website" },
          { name: "twitter:card", content: "summary_large_image" },
        ]
      : [{ title: "Not found — Scale-R Control Centre" }, { name: "robots", content: "noindex" }],
  }),
  component: Page,
  notFoundComponent: () => (
    <div className="py-20 text-center text-sm text-muted-foreground">This area doesn't exist.</div>
  ),
  errorComponent: () => (
    <div className="py-20 text-center text-sm text-muted-foreground">This area didn't load.</div>
  ),
});

function Page() {
  const { slug } = Route.useLoaderData();
  const { focus } = Route.useSearch();
  return <SectionView key={slug} slug={slug} focus={focus} />;
}
