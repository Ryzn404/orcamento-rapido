// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { recordQuoteView } from "@/server/actions/public-quote";
import { RecordView } from "./record-view";

vi.mock("@/server/actions/public-quote", () => ({ recordQuoteView: vi.fn(async () => undefined) }));

afterEach(cleanup);

describe("RecordView", () => {
  it("records the view once with the token and renders nothing", () => {
    const { container, rerender } = render(<RecordView token="tok123" version={1000} />);
    rerender(<RecordView token="tok123" version={1000} />);
    expect(container.innerHTML).toBe("");
    expect(recordQuoteView).toHaveBeenCalledTimes(1);
    expect(recordQuoteView).toHaveBeenCalledWith("tok123", 1000);
  });

  it("records again when the page shows a newer version of the quote", () => {
    const { rerender } = render(<RecordView token="tok123" version={1000} />);
    vi.mocked(recordQuoteView).mockClear();
    rerender(<RecordView token="tok123" version={2000} />);
    expect(recordQuoteView).toHaveBeenCalledWith("tok123", 2000);
  });

  it("swallows server errors", () => {
    vi.mocked(recordQuoteView).mockRejectedValueOnce(new Error("boom"));
    expect(() => render(<RecordView token="x" version={1} />)).not.toThrow();
  });
});
