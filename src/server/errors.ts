export class NotFoundError extends Error {
  constructor(message = "Não encontrado.") {
    super(message);
    this.name = "NotFoundError";
  }
}

export class ClientHasQuotesError extends Error {
  constructor() {
    super("Este cliente tem orçamentos e não pode ser excluído.");
    this.name = "ClientHasQuotesError";
  }
}
