import {
  ClipboardCheck,
  MessagesSquare,
  HelpCircle,
  Radar,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card"
import { SourceChips } from "@/components/SourceChips"
import { SectionHeading } from "@/components/SectionHeading"
import type { Briefing, Recommendation } from "@/lib/types"

export function RecommendationsSection({ briefing }: { briefing: Briefing }) {
  const { recommendations } = briefing

  return (
    <div>
      <SectionHeading
        title="Recommendations"
        description="Preparation guidance for the conversation."
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <RecCard
          icon={<ClipboardCheck className="h-4 w-4 text-primary" aria-hidden="true" />}
          title="Recommended due-diligence actions"
          items={recommendations.dueDiligence}
          numbered
        />
        <RecCard
          icon={<MessagesSquare className="h-4 w-4 text-primary" aria-hidden="true" />}
          title="Recommended discussion areas"
          items={recommendations.discussionAreas}
          numbered
        />

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-primary" aria-hidden="true" />
              <CardTitle>Questions for the client</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <ol className="space-y-2.5">
              {recommendations.clientQuestions.map((q, i) => (
                <li key={i} className="flex gap-2.5 text-sm text-muted-foreground">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-accent-foreground">
                    {i + 1}
                  </span>
                  <span className="text-pretty">{q}</span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>

        <RecCard
          icon={<Radar className="h-4 w-4 text-primary" aria-hidden="true" />}
          title="Signals to monitor"
          items={recommendations.signalsToMonitor}
        />
      </div>
    </div>
  )
}

function RecCard({
  icon,
  title,
  items,
  numbered,
}: {
  icon: React.ReactNode
  title: string
  items: Recommendation[]
  numbered?: boolean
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
        <ul className="space-y-3">
          {items.map((item, i) => (
            <li key={item.id} className="text-sm text-muted-foreground">
              <div className="flex gap-2.5">
                {numbered ? (
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground/60">
                    {i + 1}
                  </span>
                ) : (
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-muted-foreground/50" />
                )}
                <div>
                  <span className="text-pretty">{item.text}</span>
                  {item.sources ? (
                    <SourceChips sources={item.sources} className="mt-1.5" />
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
