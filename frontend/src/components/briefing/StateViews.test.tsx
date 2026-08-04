import { act, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { LoadingState } from "@/components/briefing/StateViews"

function setReducedMotion(matches: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockReturnValue({
      matches,
      media: "(prefers-reduced-motion: reduce)",
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  )
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("LoadingState", () => {
  it("starts immediately, rotates calm progress text, and cleans up its timer", () => {
    vi.useFakeTimers()
    setReducedMotion(false)
    const clearIntervalSpy = vi.spyOn(window, "clearInterval")
    const view = render(<LoadingState company="Microsoft" />)

    expect(screen.getByText("Preparing the company briefing")).toBeInTheDocument()
    expect(screen.getByText("Finding recent company news…")).toBeInTheDocument()

    act(() => vi.advanceTimersByTime(1800))
    expect(
      screen.getByText("Evaluating the most relevant developments…"),
    ).toBeInTheDocument()

    view.unmount()
    expect(clearIntervalSpy).toHaveBeenCalled()
  })

  it("keeps motion and message rotation minimized for reduced-motion users", () => {
    vi.useFakeTimers()
    setReducedMotion(true)
    render(<LoadingState company="Microsoft" />)

    const icon = screen.getByTestId("loading-ai-icon")
    expect(icon).toHaveAttribute("data-reduced-motion", "true")
    expect(icon).not.toHaveClass("animate-pulse")

    act(() => vi.advanceTimersByTime(10_000))
    expect(screen.getByText("Finding recent company news…")).toBeInTheDocument()
  })
})
