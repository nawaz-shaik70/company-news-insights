import {
  Clock,
  TrendingUp,
  AlertTriangle,
  ListChecks,
  MessageCircleQuestion,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card"
import { Badge } from "@/components/ui/Badge"
import { SourceChips } from "@/components/SourceChips"
import { SectionHeading } from "@/components/SectionHeading"
import { ArticleCard } from "./ArticleCard"
import type { Briefing } from "@/lib/types"

export function OverviewSection({ briefing }: { briefing: Briefing }) {
  const { overview, articles } = briefing
  const topArticles = articles.filter((a) => a.relevance === "High").slice(0, 3)

  return (
    <div>
      <SectionHeading
        title="Executive briefing"
        description="A 60-second read to prepare for the client conversation."
        action={
          <Badge tone="neutral">
            <Clock className="mr-1 h-3 w-3" aria-hidden="true" />
            ~60 sec read
          </Badge>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
                {overview.executiveSummary}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Top developments</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {overview.topDevelopments.map((d, i) => (
                <div
                  key={d.id}
                  className="border-b border-border pb-4 last:border-0 last:pb-0"
                >
                  <div className="flex gap-3">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-accent-foreground">
                      {i + 1}
                    </span>
                    <div>
                      <h4 className="text-sm font-semibold text-foreground">
                        {d.title}
                      </h4>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                        {d.detail}
                      </p>
                      <SourceChips sources={d.sources} className="mt-2" />
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Top supporting news</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {topArticles.map((a) => (
                <ArticleCard key={a.id} article={a} compact />
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <ListCard
            icon={<TrendingUp className="h-4 w-4 text-primary" aria-hidden="true" />}
            title="Why this may matter"
            items={overview.whyItMatters}
          />
          <ListCard
            icon={
              <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
            }
            title="Risks & uncertainties"
            items={overview.risks}
          />
          <ListCard
            icon={<ListChecks className="h-4 w-4 text-primary" aria-hidden="true" />}
            title="Recommended preparation"
            items={overview.prepActions}
          />
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <MessageCircleQuestion
                  className="h-4 w-4 text-primary"
                  aria-hidden="true"
                />
                <CardTitle>Client discussion questions</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <ol className="space-y-2">
                {overview.discussionQuestions.map((q, i) => (
                  <li key={i} className="flex gap-2 text-sm text-muted-foreground">
                    <span className="font-medium text-foreground/60">{i + 1}.</span>
                    <span className="text-pretty">{q}</span>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

function ListCard({
  icon,
  title,
  items,
}: {
  icon: React.ReactNode
  title: string
  items: string[]
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          {icon}
          <CardTitle>{title}</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        <ul className="space-y-2">
          {items.map((item, i) => (
            <li key={i} className="flex gap-2 text-sm text-muted-foreground">
              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-muted-foreground/50" />
              <span className="text-pretty">{item}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
