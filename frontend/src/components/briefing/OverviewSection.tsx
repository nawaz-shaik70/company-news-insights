import type { ReactNode } from "react"
import {
  AlertTriangle,
  Clock,
  ListChecks,
  TrendingUp,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card"
import { Badge } from "@/components/ui/Badge"
import { SourceChips } from "@/components/SourceChips"
import { SectionHeading } from "@/components/SectionHeading"
import { ArticleCard } from "./ArticleCard"
import type {
  Article,
  BriefingContent,
  BriefingFinding,
  BriefingRecommendation,
} from "@/lib/types"

export function OverviewSection({
  briefing,
  articles,
}: {
  briefing: BriefingContent
  articles: Article[]
}) {
  // Generated sections can be empty, so only render cards with useful content.
  const topArticles = articles.filter((article) => article.title.trim()).slice(0, 3)
  const summary = briefing.executive_summary?.text.trim()
  const developments = briefing.key_developments.filter(
    (development) => development.title.trim() || development.detail.trim(),
  )
  const insights = briefing.insights.filter(
    (insight) => insight.title.trim() || insight.detail.trim(),
  )
  const risks = briefing.risks_and_uncertainties.filter(
    (risk) => risk.title.trim() || risk.detail.trim(),
  )
  const recommendations = briefing.recommendations.filter(
    (recommendation) =>
      recommendation.action.trim() || recommendation.rationale.trim(),
  )
  const hasPrimaryContent =
    Boolean(summary) || developments.length > 0 || topArticles.length > 0
  const hasSidebarContent =
    insights.length > 0 ||
    risks.length > 0 ||
    recommendations.length > 0

  if (!hasPrimaryContent && !hasSidebarContent) {
    return null
  }

  return (
    <div>
      <SectionHeading
        title="Executive briefing"
        description="A concise, source-grounded view of recent company developments."
        action={
          <Badge tone="neutral">
            <Clock className="mr-1 h-3 w-3" aria-hidden="true" />
            ~60 sec read
          </Badge>
        }
      />

      <div
        className={
          hasPrimaryContent && hasSidebarContent
            ? "grid gap-5 lg:grid-cols-3"
            : "grid gap-5"
        }
      >
        {hasPrimaryContent ? (
          <div className={hasSidebarContent ? "space-y-5 lg:col-span-2" : "space-y-5"}>
          {summary ? (
            <Card>
              <CardHeader>
                <CardTitle>Summary</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
                  {summary}
                </p>
                <SourceChips
                  sources={briefing.executive_summary?.sources ?? []}
                  className="mt-3"
                />
              </CardContent>
            </Card>
          ) : null}

          {developments.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Top developments</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {developments.map((development, index) => (
                  <div
                    key={`${development.title}-${index}`}
                    className="border-b border-border pb-4 last:border-0 last:pb-0"
                  >
                    <div className="flex gap-3">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-accent-foreground">
                        {index + 1}
                      </span>
                      <div>
                        {development.title.trim() ? (
                          <h4 className="text-sm font-semibold text-foreground">
                            {development.title}
                          </h4>
                        ) : null}
                        {development.detail.trim() ? (
                          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                            {development.detail}
                          </p>
                        ) : null}
                        <SourceChips
                          sources={development.sources}
                          className="mt-2"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}

          {topArticles.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Top supporting news</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {topArticles.map((article) => (
                  <ArticleCard key={article.id} article={article} compact />
                ))}
              </CardContent>
            </Card>
          ) : null}
          </div>
        ) : null}

        {hasSidebarContent ? (
          <div className="space-y-5">
          <FindingListCard
            icon={<TrendingUp className="h-4 w-4 text-primary" aria-hidden="true" />}
            title="Why this may matter"
            items={insights}
          />
          <FindingListCard
            icon={
              <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
            }
            title="Risks & uncertainties"
            items={risks}
          />
          <RecommendationListCard
            icon={<ListChecks className="h-4 w-4 text-primary" aria-hidden="true" />}
            title="Recommended preparation"
            items={recommendations}
          />
          </div>
        ) : null}
      </div>
    </div>
  )
}

function FindingListCard({
  icon,
  title,
  items,
}: {
  icon: ReactNode
  title: string
  items: BriefingFinding[]
}) {
  if (items.length === 0) return null

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          {icon}
          <CardTitle>{title}</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        <ul className="space-y-3">
          {items.map((item, index) => (
            <li key={`${item.title}-${index}`} className="text-sm text-muted-foreground">
              {item.title.trim() ? (
                <p className="font-medium text-foreground">{item.title}</p>
              ) : null}
              {item.detail.trim() ? (
                <p className="mt-1 text-pretty">{item.detail}</p>
              ) : null}
              <SourceChips sources={item.sources} className="mt-1.5" />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

function RecommendationListCard({
  icon,
  title,
  items,
}: {
  icon: ReactNode
  title: string
  items: BriefingRecommendation[]
}) {
  if (items.length === 0) return null

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          {icon}
          <CardTitle>{title}</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        <ul className="space-y-3">
          {items.map((item, index) => (
            <li key={`${item.action}-${index}`} className="text-sm text-muted-foreground">
              {item.action.trim() ? (
                <p className="font-medium text-foreground">{item.action}</p>
              ) : null}
              {item.rationale.trim() ? (
                <p className="mt-1 text-pretty">{item.rationale}</p>
              ) : null}
              <SourceChips sources={item.sources} className="mt-1.5" />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
