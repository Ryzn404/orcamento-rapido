// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { recordQuoteView } from "@/server/actions/public-quote";
import { RecordView } from "./record-view";

vi.mock("@/server/actions/public-quote", () => ({ recordQuoteView: vi.fn(async () => undefined) }));

afterEach(cleanup);

describe("RecordView", () => {
  it("records the view once with the token and renders nothing", () => {
    const { container } = render(<RecordView token="tok123" />);
    expect(container.innerHTML).toBe("");
    expect(recordQuoteView).toHaveBeenCalledTimes(1);
    expect(recordQuoteView).toHaveBeenCalledWith("tok123");
  });

  it("swallows server errors", () => {
    vi.mocked(recordQuoteView).mockRejectedValueOnce(new Error("boom"));
    expect(() => render(<RecordView token="x" />)).not.toThrow();
  });
});
