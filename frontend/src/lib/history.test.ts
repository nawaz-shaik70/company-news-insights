import { beforeEach, describe, expect, it } from "vitest"
import {
  deleteRecentBriefing,
  loadRecentBriefing,
  loadRecentBriefings,
  saveRecentBriefing,
} from "@/lib/history"
import type { BriefingResponse } from "@/lib/types"

function responseFor(company: string): BriefingResponse {
  return {
    company,
    status: "complete",
    article_count: 3,
    providers_used: ["NewsAPI"],
    articles: [],
    briefing: null,
  }
}

beforeEach(() => {
  window.localStorage.clear()
})

describe("recent briefing history", () => {
  it("stores recent searches and keeps the latest result for each company", () => {
    saveRecentBriefing(responseFor("Microsoft"))
    saveRecentBriefing(responseFor("Contoso"))
    const history = saveRecentBriefing({
      ...responseFor("Microsoft"),
      article_count: 5,
    })

    expect(history).toHaveLength(2)
    expect(history[0]).toMatchObject({
      company: "Microsoft",
      articleCount: 5,
      response: { company: "Microsoft", article_count: 5 },
    })
    expect(history[1]).toMatchObject({
      company: "Contoso",
      articleCount: 3,
      response: { company: "Contoso", article_count: 3 },
    })
  })

  it("stores the full briefing response for an instant history view", () => {
    const response = responseFor("Microsoft")
    saveRecentBriefing(response)

    const [saved] = loadRecentBriefings()
    expect(loadRecentBriefing(saved.id)?.response).toEqual(response)
  })

  it("removes a selected history item and its cached response", () => {
    const [item] = saveRecentBriefing(responseFor("Microsoft"))

    deleteRecentBriefing(item.id)

    expect(loadRecentBriefings()).toEqual([])
  })
})

