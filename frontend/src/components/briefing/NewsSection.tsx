import { useMemo } from "react"
import { Info } from "lucide-react"
import { SectionHeading } from "@/components/SectionHeading"
import { ArticleCard } from "./ArticleCard"
import type { Article } from "@/lib/types"

export function NewsSection({
  articles,
  articleCount,
  period,
}: {
  articles: Article[]
  articleCount: number
  period: number
}) {

  const sorted = useMemo(() => {
    const list = articles.filter((article) => article.title.trim())
    list.sort(
      (a, b) =>
        new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
    )
    return list
  }, [articles])

  if (sorted.length === 0) return null

  return (
    <div>
      <SectionHeading
        title="News"
        description={`${articleCount} articles from the last ${period} days.`}
        action={
          <span className="inline-flex h-8 items-center rounded-md border border-border bg-surface px-3 text-sm font-medium text-foreground shadow-sm">
            Newest
          </span>
        }
      />

      <div className="mb-4 flex items-start gap-2 rounded-md border border-border bg-muted px-3 py-2.5">
        <Info
          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
        <p className="text-xs leading-relaxed text-muted-foreground">
          Full article text may not be available. Summaries are provided by
          publishers — open the original source to read the complete article.
        </p>
      </div>

      <div className="space-y-3">
        {sorted.map((a) => (
          <ArticleCard key={a.id} article={a} />
        ))}
      </div>
    </div>
  )
}
