// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { TextField } from "./fields";

afterEach(cleanup);

// Next keeps the pages already visited in the document, so two forms with a "name" field coexist.
it("links each label and message to its own field when two pages use the same name", () => {
  render(
    <>
      <TextField label="Nome do serviço" name="name" error="Nome curto." />
      <TextField label="Nome do cliente" name="name" hint="Como aparece no orçamento." />
    </>,
  );
  const [service, client] = [screen.getByLabelText("Nome do serviço"), screen.getByLabelText("Nome do cliente")];
  expect(service).not.toBe(client);
  expect(document.getElementById(service.getAttribute("aria-describedby")!)?.textContent).toBe("Nome curto.");
  expect(document.getElementById(client.getAttribute("aria-describedby")!)?.textContent).toBe("Como aparece no orçamento.");
});
