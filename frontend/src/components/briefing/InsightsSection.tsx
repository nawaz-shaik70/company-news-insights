import { AlertTriangle, CheckCircle2, Sparkles } from "lucide-react"
import { Card, CardContent } from "@/components/ui/Card"
import { Badge } from "@/components/ui/Badge"
import { SourceChips } from "@/components/SourceChips"
import { SectionHeading } from "@/components/SectionHeading"
import type { BriefingContent, BriefingFinding } from "@/lib/types"

export function InsightsSection({ briefing }: { briefing: BriefingContent }) {
  // `as const` keeps each badge tone narrow enough for the Badge component.
  const groups = [
    {
      title: "Key developments",
      findings: briefing.key_developments,
      badge: "Source-grounded",
      tone: "success" as const,
    },
    {
      title: "Possible business implications",
      findings: briefing.insights,
      badge: "AI-generated",
      tone: "primary" as const,
    },
    {
      title: "Risks & uncertainties",
      findings: briefing.risks_and_uncertainties,
      badge: "Risk or uncertainty",
      tone: "warning" as const,
    },
  ].filter(({ findings }) =>
    findings.some((finding) => finding.title.trim() || finding.detail.trim()),
  )

  if (groups.length === 0) return null

  return (
    <div>
      <SectionHeading
        title="Insights"
        description="Source-grounded developments, business implications, and uncertainties from recent reporting."
      />

      <div className="space-y-6">
        {groups.map((group) => (
          <FindingGroup key={group.title} {...group} />
        ))}
      </div>
    </div>
  )
}

function FindingGroup({
  title,
  findings,
  badge,
  tone,
}: {
  title: string
  findings: BriefingFinding[]
  badge: string
  tone: "success" | "primary" | "warning"
}) {
  const visibleFindings = findings.filter(
    (finding) => finding.title.trim() || finding.detail.trim(),
  )
  if (visibleFindings.length === 0) return null

  const Icon =
    tone === "success" ? CheckCircle2 : tone === "warning" ? AlertTriangle : Sparkles

  return (
    <section>
      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </h3>
      <div
        className={
          visibleFindings.length > 1 ? "grid gap-3 md:grid-cols-2" : "grid gap-3"
        }
      >
        {visibleFindings.map((finding, index) => (
          <Card key={`${finding.title}-${index}`}>
            <CardContent className="py-4">
              <div className="mb-2 flex items-start justify-between gap-3">
                {finding.title.trim() ? (
                  <h4 className="text-sm font-semibold text-foreground">
                    {finding.title}
                  </h4>
                ) : null}
                <Badge tone={tone}>
                  <Icon className="mr-1 h-3 w-3" aria-hidden="true" />
                  {badge}
                </Badge>
              </div>
              {finding.detail.trim() ? (
                <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
                  {finding.detail}
                </p>
              ) : null}
              <SourceChips sources={finding.sources} className="mt-3" />
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  )
}
