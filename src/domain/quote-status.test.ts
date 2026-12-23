import { describe, expect, test } from "vitest";
import {
  afterEdit,
  approve,
  canEdit,
  computeExpiresAt,
  effectiveStatus,
  markPaid,
  markSent,
  quoteVersion,
  QuoteTransitionError,
  recordView,
  requestChanges,
  staleEditMessage,
  type QuoteState,
} from "./quote-status";

const now = new Date("2026-12-19T15:00:00Z");
const expiresAt = new Date("2027-01-04T02:59:59.999Z");
const afterExpiry = new Date(expiresAt.getTime() + 1);
const state = (status: QuoteState["status"], expires: Date | null = expiresAt): QuoteState => ({
  status,
  validityDays: 15,
  expiresAt: expires,
});

function transitionError(fn: () => unknown): QuoteTransitionError {
  try {
    fn();
  } catch (error) {
    if (error instanceof QuoteTransitionError) return error;
    throw error;
  }
  throw new Error("expected a QuoteTransitionError");
}

describe("computeExpiresAt", () => {
  test("is the end of the São Paulo day, validityDays after sending", () => {
    expect(computeExpiresAt(now, 15).toISOString()).toBe("2027-01-04T02:59:59.999Z");
  });
});

describe("effectiveStatus", () => {
  test("a sent or viewed quote is valid through expiresAt and expired after it", () => {
    expect(effectiveStatus(state("sent"), expiresAt)).toBe("sent");
    expect(effectiveStatus(state("viewed"), afterExpiry)).toBe("expired");
    expect(effectiveStatus(state("sent"), afterExpiry)).toBe("expired");
  });

  test("answered, paid and draft quotes never expire", () => {
    expect(effectiveStatus(state("approved"), afterExpiry)).toBe("approved");
    expect(effectiveStatus(state("changes_requested"), afterExpiry)).toBe("changes_requested");
    expect(effectiveStatus(state("draft", null), afterExpiry)).toBe("draft");
  });
});

describe("markSent", () => {
  test("sends a draft and starts the validity", () => {
    expect(markSent(state("draft", null), now)).toEqual({
      status: "sent",
      sentAt: now,
      expiresAt: computeExpiresAt(now, 15),
      viewedAt: null,
    });
  });

  test("re-sends an expired quote", () => {
    expect(markSent(state("viewed"), afterExpiry).status).toBe("sent");
  });

  test("does not re-send a quote that is still out with the client", () => {
    expect(transitionError(() => markSent(state("sent"), now)).code).toBe("not_allowed");
  });
});

describe("recordView", () => {
  test("first opening of a sent quote marks it viewed", () => {
    expect(recordView(state("sent"), now)).toEqual({ status: "viewed", viewedAt: now });
  });

  test("later openings, answered and expired quotes change nothing", () => {
    expect(recordView(state("viewed"), now)).toBeNull();
    expect(recordView(state("approved"), now)).toBeNull();
    expect(recordView(state("sent"), afterExpiry)).toBeNull();
  });
});

describe("approve", () => {
  test("stores who approved and when, trimming the name", () => {
    expect(approve(state("viewed"), "  Carla Mendes ", now)).toEqual({
      status: "approved",
      approvedAt: now,
      approvedByName: "Carla Mendes",
    });
  });

  test("an expired quote cannot be approved", () => {
    expect(transitionError(() => approve(state("sent"), "Carla", afterExpiry)).code).toBe("expired");
  });

  test("a quote cannot be approved twice", () => {
    expect(transitionError(() => approve(state("approved"), "Outra pessoa", now)).code).toBe("not_allowed");
  });

  test("the name is required", () => {
    expect(transitionError(() => approve(state("sent"), " ", now)).code).toBe("invalid_input");
  });
});

describe("requestChanges", () => {
  test("stores the client's message", () => {
    expect(requestChanges(state("sent"), " Trocar o disjuntor ", now)).toEqual({
      status: "changes_requested",
      changesRequestedAt: now,
      changesRequestMessage: "Trocar o disjuntor",
    });
  });

  test("needs a message and an open quote", () => {
    expect(transitionError(() => requestChanges(state("sent"), "ok", now)).code).toBe("invalid_input");
    expect(transitionError(() => requestChanges(state("approved"), "Trocar", now)).code).toBe("not_allowed");
    expect(transitionError(() => requestChanges(state("viewed"), "Trocar", afterExpiry)).code).toBe("expired");
  });
});

describe("markPaid", () => {
  test("only an approved quote can be marked paid", () => {
    expect(markPaid(state("approved"), now)).toEqual({ status: "paid", paidAt: now });
    expect(transitionError(() => markPaid(state("sent"), now)).code).toBe("not_allowed");
  });
});

describe("editing", () => {
  test("a draft stays a draft", () => {
    expect(afterEdit(state("draft", null), now)).toEqual({});
  });

  test("editing a quote with changes requested sends it again with a new validity", () => {
    expect(afterEdit(state("changes_requested"), now)).toEqual({
      status: "sent",
      sentAt: now,
      expiresAt: computeExpiresAt(now, 15),
      viewedAt: null,
    });
  });

  test("sent, viewed and expired quotes go back to sent", () => {
    expect(afterEdit(state("viewed"), now).status).toBe("sent");
    expect(afterEdit(state("sent"), afterExpiry).status).toBe("sent");
  });

  test("approved and paid quotes are locked", () => {
    expect(canEdit(state("approved"), now)).toBe(false);
    expect(canEdit(state("paid"), now)).toBe(false);
    expect(canEdit(state("sent"), now)).toBe(true);
    expect(transitionError(() => afterEdit(state("paid"), now)).code).toBe("not_allowed");
  });
});

describe("quoteVersion", () => {
  const at = (minutes: number) => new Date(now.getTime() + minutes * 60_000);
  const version = (status: QuoteState["status"], updated: number, sent: number | null, asked: number | null = null) =>
    quoteVersion({
      status,
      updatedAt: at(updated),
      sentAt: sent === null ? null : at(sent),
      changesRequestedAt: asked === null ? null : at(asked),
    });

  test("a draft changes version at each edit and when it is sent", () => {
    expect(version("draft", 1, null)).not.toBe(version("draft", 2, null));
    expect(version("sent", 3, 3)).not.toBe(version("draft", 2, null));
  });

  test("a view by the client is not a new version; a change request and a new send are", () => {
    expect(version("viewed", 5, 3)).toBe(version("sent", 3, 3));
    expect(version("changes_requested", 6, 3, 6)).not.toBe(version("viewed", 5, 3));
    expect(version("sent", 8, 8, 6)).not.toBe(version("changes_requested", 6, 3, 6));
  });
});

describe("staleEditMessage", () => {
  test("shows the client's request, which the provider has not read yet", () => {
    expect(staleEditMessage({ status: "changes_requested", changesRequestMessage: "Tira a fiação" })).toBe(
      "O cliente pediu um ajuste enquanto você editava: “Tira a fiação”. Confira o orçamento e salve de novo para enviar esta versão.",
    );
  });

  test("otherwise says that saving again replaces the other version", () => {
    expect(staleEditMessage({ status: "sent", changesRequestMessage: null })).toBe(
      "Este orçamento mudou em outra janela enquanto você editava. Se salvar de novo, esta versão substitui a outra.",
    );
  });
});
