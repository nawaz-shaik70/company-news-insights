import { ExternalLink } from "lucide-react"
import { Badge } from "@/components/ui/Badge"
import type { Article } from "@/lib/types"

const relevanceTone = {
  High: "primary",
  Medium: "neutral",
  Low: "muted",
} as const

export function ArticleCard({
  article,
  compact,
}: {
  article: Article
  compact?: boolean
}) {
  return (
    <article className="flex gap-4 rounded-lg border border-border bg-surface p-4 transition-colors hover:border-ring/40">
      {article.image ? (
        <img
          src={article.image || "/placeholder.svg"}
          alt=""
          className="h-20 w-28 shrink-0 rounded-md border border-border object-cover"
        />
      ) : null}

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-sm font-semibold leading-snug text-foreground text-pretty">
            {article.title}
          </h3>
          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 text-muted-foreground hover:text-primary"
            aria-label={`Read original: ${article.title}`}
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>

        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <span className="font-medium text-foreground/70">{article.source}</span>
          <span aria-hidden="true">·</span>
          <span>{article.relativeTime}</span>
          {article.relevance ? (
            <Badge tone={relevanceTone[article.relevance]} className="ml-1">
              {article.relevance} relevance
            </Badge>
          ) : null}
        </div>

        {!compact ? (
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty">
            {article.summary}
          </p>
        ) : null}

        <div className="mt-2 flex items-center gap-3">
          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            Read original
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
          {!article.fullTextAvailable ? (
            <span className="text-xs text-muted-foreground">
              Summary only — full text unavailable
            </span>
          ) : null}
        </div>
      </div>
    </article>
  )
}
