import { CheckCircle2, Sparkles } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card"
import { Badge } from "@/components/ui/Badge"
import { SourceChips } from "@/components/SourceChips"
import { SectionHeading } from "@/components/SectionHeading"
import type { Briefing, Insight } from "@/lib/types"

export function InsightsSection({ briefing }: { briefing: Briefing }) {
  const { insights } = briefing

  return (
    <div>
      <SectionHeading
        title="Insights"
        description="Reported facts and AI interpretation are labeled separately. Every insight cites its supporting sources."
      />

      <Card className="mb-5">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Executive summary</CardTitle>
            <Badge tone="primary">
              <Sparkles className="mr-1 h-3 w-3" aria-hidden="true" />
              AI-generated
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
            {insights.executiveSummary}
          </p>
        </CardContent>
      </Card>

      <div className="space-y-6">
        <InsightGroup title="Key developments" insights={insights.keyDevelopments} />
        <InsightGroup
          title="Possible business implications"
          insights={insights.implications}
        />
        <InsightGroup title="Risks & uncertainties" insights={insights.risks} />
      </div>
    </div>
  )
}

function InsightGroup({
  title,
  insights,
}: {
  title: string
  insights: Insight[]
}) {
  return (
    <section>
      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </h3>
      <div className="grid gap-3 md:grid-cols-2">
        {insights.map((insight) => (
          <Card key={insight.id}>
            <CardContent className="py-4">
              <div className="mb-2 flex items-start justify-between gap-3">
                <h4 className="text-sm font-semibold text-foreground">
                  {insight.title}
                </h4>
                {insight.kind === "Reported fact" ? (
                  <Badge tone="success">
                    <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden="true" />
                    Reported fact
                  </Badge>
                ) : (
                  <Badge tone="primary">
                    <Sparkles className="mr-1 h-3 w-3" aria-hidden="true" />
                    AI inference
                  </Badge>
                )}
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
                {insight.body}
              </p>
              <SourceChips sources={insight.sources} className="mt-3" />
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  )
}
