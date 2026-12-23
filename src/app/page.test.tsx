// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import Home from "./page";

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

it("offers the demo account only where the sign-in page has it", () => {
  render(<Home />);
  expect(screen.getByRole("link", { name: "Ver a conta de demonstração" })).toBeTruthy();
  cleanup();
  vi.stubEnv("SHOW_DEMO_LOGIN", "false");
  render(<Home />);
  expect(screen.queryByRole("link", { name: "Ver a conta de demonstração" })).toBeNull();
});
