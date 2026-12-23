// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { buildQuoteView } from "@/server/quote-view";
import { quoteFixture } from "@/test/quote-fixture";
import { QuoteSummary } from "./quote-summary";

afterEach(cleanup);

describe("QuoteSummary", () => {
  it.each([
    [1, "Validade de 1 dia, contada a partir do envio."],
    [15, "Validade de 15 dias, contada a partir do envio."],
  ])("says how long a draft with %i day(s) of validity will be valid", (validityDays, text) => {
    const draft = quoteFixture({ status: "draft", sentAt: null, expiresAt: null, validityDays });
    render(<QuoteSummary view={buildQuoteView(draft, new Date("2026-12-19T15:00:00Z"), "https://app.example")} />);
    expect(screen.getByText(text)).toBeTruthy();
  });
});
