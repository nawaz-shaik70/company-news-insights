import { useState, type FormEvent } from "react"
import { useNavigate } from "react-router-dom"
import { Search } from "lucide-react"
import { Button } from "@/components/ui/Button"
import { cn } from "@/lib/utils"

export default function LandingPage() {
  const navigate = useNavigate()
  const [company, setCompany] = useState("")
  const [submitting, setSubmitting] = useState(false)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (e.nativeEvent && (e.nativeEvent as unknown as { isComposing?: boolean }).isComposing) {
      return
    }
    const normalizedCompany = company.trim()
    if (submitting || normalizedCompany.length < 2) return
    setSubmitting(true)
    const params = new URLSearchParams({ company: normalizedCompany })
    navigate(`/briefing?${params.toString()}`)
  }

  return (
    <main className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-6">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-primary">
            <Search className="h-3.5 w-3.5 text-primary-foreground" aria-hidden="true" />
          </div>
          <span className="text-sm font-semibold text-foreground">News Insights</span>
        </div>
      </header>

      <div className="flex flex-1 items-center justify-center px-6 py-16">
        <div className="w-full max-w-xl">
          <div className="mb-8 flex flex-col items-center text-center">
            <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft">
              <Search className="h-6 w-6 text-primary" aria-hidden="true" />
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground text-balance sm:text-4xl">
              Company News, Clear Insights
            </h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground text-pretty sm:text-base">
              Turn recent company news into a concise, source-grounded briefing to
              prepare for your next client conversation.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="rounded-lg border border-border bg-surface p-5 shadow-sm"
          >
            <label
              htmlFor="company"
              className="mb-1.5 block text-sm font-medium text-foreground"
            >
              Company name
            </label>
            <input
              id="company"
              type="text"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Enter company name (e.g., Northwind Materials)"
              className={cn(
                "h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground",
                "placeholder:text-muted-foreground",
                "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1 focus:ring-offset-background",
              )}
            />

            <Button
              type="submit"
              className="mt-5 w-full"
              disabled={submitting || company.trim().length < 2}
            >
              Generate Briefing
            </Button>
          </form>
        </div>
      </div>
    </main>
  )
}
