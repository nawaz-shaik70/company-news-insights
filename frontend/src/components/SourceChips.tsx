import { FileText } from "lucide-react"
import type { SourceReference } from "@/lib/types"
import { cn } from "@/lib/utils"

export function SourceChips({
  sources,
  className,
}: {
  sources: SourceReference[]
  className?: string
}) {
  if (!sources?.length) return null
  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      <span className="text-xs text-muted-foreground">Sources:</span>
      {sources.map((s) => (
        <a
          key={s.url}
          href={s.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open source: ${s.title} (${s.source})`}
          title={s.title}
          className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2 py-0.5 text-xs text-muted-foreground"
        >
          <FileText className="h-3 w-3" aria-hidden="true" />
          {s.source}
        </a>
      ))}
    </div>
  )
}
