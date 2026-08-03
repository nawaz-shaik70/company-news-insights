import { useMemo, useState } from "react"
import { Info } from "lucide-react"
import { SectionHeading } from "@/components/SectionHeading"
import { ArticleCard } from "./ArticleCard"
import { cn } from "@/lib/utils"
import type { Briefing } from "@/lib/types"

type Sort = "relevant" | "newest"

const relevanceRank = { High: 0, Medium: 1, Low: 2 }

export function NewsSection({ briefing }: { briefing: Briefing }) {
  const [sort, setSort] = useState<Sort>("relevant")

  const sorted = useMemo(() => {
    const list = [...briefing.articles]
    if (sort === "relevant") {
      list.sort(
        (a, b) => relevanceRank[a.relevance] - relevanceRank[b.relevance],
      )
    } else {
      list.sort(
        (a, b) =>
          new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
      )
    }
    return list
  }, [briefing.articles, sort])

  return (
    <div>
      <SectionHeading
        title="News"
        description={`${briefing.articleCount} articles from the last ${briefing.period} days.`}
        action={
          <div className="inline-flex rounded-md border border-border bg-muted p-1">
            {(["relevant", "newest"] as Sort[]).map((s) => (
              <button
                key={s}
                onClick={() => setSort(s)}
                aria-pressed={sort === s}
                className={cn(
                  "h-8 rounded px-3 text-sm font-medium capitalize transition-colors",
                  sort === s
                    ? "bg-surface text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {s === "relevant" ? "Most relevant" : "Newest"}
              </button>
            ))}
          </div>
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
