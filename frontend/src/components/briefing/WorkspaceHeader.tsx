import { useState, type FormEvent } from "react"
import { ArrowLeft, Search } from "lucide-react"
import { Button } from "@/components/ui/Button"
import { Badge } from "@/components/ui/Badge"
import { cn } from "@/lib/utils"

export function WorkspaceHeader({
  company,
  period,
  articleCount,
  onBack,
  onSearch,
  showMeta,
}: {
  company: string
  period: number
  articleCount: number
  onBack: () => void
  onSearch: (company: string) => void
  showMeta: boolean
}) {
  const [value, setValue] = useState("")
  const [open, setOpen] = useState(false)

  function submit(e: FormEvent) {
    e.preventDefault()
    if (
      e.nativeEvent &&
      (e.nativeEvent as unknown as { isComposing?: boolean }).isComposing
    ) {
      return
    }
    if (!value.trim()) return
    onSearch(value.trim())
    setValue("")
    setOpen(false)
  }

  return (
    <header className="border-b border-border bg-surface">
      <div className="flex items-center justify-between gap-4 px-6 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <Button variant="ghost" size="sm" onClick={onBack} aria-label="Back to search">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-base font-semibold text-foreground">
                {company}
              </h1>
              {showMeta ? (
                <Badge tone="primary">Company briefing</Badge>
              ) : null}
            </div>
            {showMeta ? (
              <p className="mt-0.5 text-xs text-muted-foreground">
                Last {period} days · {articleCount} articles
              </p>
            ) : (
              <p className="mt-0.5 text-xs text-muted-foreground">
                Preparing briefing
              </p>
            )}
          </div>
        </div>

        <div className="shrink-0">
          {open ? (
            <form onSubmit={submit} className="flex items-center gap-2">
              <input
                autoFocus
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="Enter another company"
                className={cn(
                  "h-9 w-56 rounded-md border border-input bg-background px-3 text-sm text-foreground",
                  "placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring",
                )}
              />
              <Button type="submit" size="sm">
                Search
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
            </form>
          ) : (
            <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
              <Search className="h-4 w-4" aria-hidden="true" />
              New company
            </Button>
          )}
        </div>
      </div>
    </header>
  )
}
