import {
  Search,
  LayoutDashboard,
  Newspaper,
  Lightbulb,
  ClipboardCheck,
} from "lucide-react"
import { cn } from "@/lib/utils"

export type SectionId = "overview" | "news" | "insights" | "recommendations"

const items: { id: SectionId; label: string; icon: typeof Search }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "news", label: "News", icon: Newspaper },
  { id: "insights", label: "Insights", icon: Lightbulb },
  { id: "recommendations", label: "Recommendations", icon: ClipboardCheck },
]

export function Sidebar({
  active,
  onSelect,
}: {
  active: SectionId
  onSelect: (id: SectionId) => void
}) {
  return (
    <nav
      aria-label="Briefing sections"
      className="flex h-full flex-col gap-1 border-r border-border bg-surface p-3"
    >
      <div className="mb-4 flex items-center gap-2 px-2 pt-1">
        <div className="flex h-6 w-6 items-center justify-center rounded-md bg-primary">
          <Search className="h-3.5 w-3.5 text-primary-foreground" aria-hidden="true" />
        </div>
        <span className="text-sm font-semibold text-foreground">News Insights</span>
      </div>

      {items.map((item) => {
        const Icon = item.icon
        const isActive = active === item.id
        return (
          <button
            key={item.id}
            onClick={() => onSelect(item.id)}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              isActive
                ? "bg-primary-soft text-accent-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {item.label}
          </button>
        )
      })}
    </nav>
  )
}
