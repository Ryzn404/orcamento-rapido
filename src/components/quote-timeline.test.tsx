// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { buildQuoteView } from "@/server/quote-view";
import { quoteFixture } from "@/test/quote-fixture";
import { QuoteTimeline } from "./quote-timeline";

afterEach(cleanup);

const NOW = new Date("2026-12-19T15:00:00Z");

describe("QuoteTimeline", () => {
  it("keeps what the client asked after the quote is sent again", () => {
    const quote = quoteFixture({
      status: "sent",
      changesRequestedAt: new Date("2026-12-18T14:00:00Z"),
      changesRequestMessage: "Tira a fiação, por favor",
      sentAt: new Date("2026-12-18T15:00:00Z"),
    });
    render(<QuoteTimeline view={buildQuoteView(quote, NOW, "https://app.example")} />);

    const events = screen.getAllByRole("listitem");
    expect(events.map((event) => event.querySelector("p")?.textContent)).toEqual([
      "Criado",
      "Ajuste solicitado",
      "Enviado ao cliente",
    ]);
    expect(within(events[1]).getByText("Tira a fiação, por favor")).toBeTruthy();
  });
});
