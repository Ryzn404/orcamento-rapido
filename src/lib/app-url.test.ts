import { describe, expect, it } from "vitest";
import { appUrlFrom } from "./app-url";

describe("appUrlFrom", () => {
  it("prefers APP_URL and drops the trailing slash", () => {
    expect(appUrlFrom(" https://orcamento.example/ ", new Headers({ host: "other.example" }))).toBe(
      "https://orcamento.example",
    );
  });

  it("falls back to the forwarded host and protocol, taking the first of a list", () => {
    const headers = new Headers({ "x-forwarded-host": "app.example, proxy.internal", "x-forwarded-proto": "https,http" });
    expect(appUrlFrom("", headers)).toBe("https://app.example");
  });

  it("uses http for localhost and https for other hosts when no protocol is forwarded", () => {
    expect(appUrlFrom(undefined, new Headers({ host: "localhost:3000" }))).toBe("http://localhost:3000");
    expect(appUrlFrom(undefined, new Headers({ host: "127.0.0.1:3100" }))).toBe("http://127.0.0.1:3100");
    expect(appUrlFrom(undefined, new Headers({ host: "app.example" }))).toBe("https://app.example");
  });
});
