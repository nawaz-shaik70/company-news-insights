import { ClipboardCheck } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card"
import { SourceChips } from "@/components/SourceChips"
import { SectionHeading } from "@/components/SectionHeading"
import type { BriefingContent } from "@/lib/types"

export function RecommendationsSection({
  briefing,
}: {
  briefing: BriefingContent
}) {
  const recommendations = briefing.recommendations.filter(
    (recommendation) =>
      recommendation.action.trim() || recommendation.rationale.trim(),
  )
  const cardCount = recommendations.length

  if (recommendations.length === 0) return null

  return (
    <div>
      <SectionHeading
        title="Recommendations"
        description="Practical preparation guidance grounded in the available sources."
      />

      <div className={cardCount > 1 ? "grid gap-5 lg:grid-cols-2" : "grid gap-5"}>
        {recommendations.map((recommendation, index) => (
          <Card key={`${recommendation.action}-${index}`}>
            <CardHeader>
              <div className="flex items-start gap-2">
                <ClipboardCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                {recommendation.action.trim() ? (
                  <CardTitle>{recommendation.action}</CardTitle>
                ) : null}
              </div>
            </CardHeader>
            <CardContent>
              {recommendation.rationale.trim() ? (
                <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
                  {recommendation.rationale}
                </p>
              ) : null}
              <SourceChips sources={recommendation.sources} className="mt-3" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
