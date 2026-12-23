/** SHOW_DEMO_LOGIN=false hides the demo account from the home and sign-in pages. */
export const showDemoLogin = () => process.env.SHOW_DEMO_LOGIN !== "false";

/** Credentials of the fictitious demo account created by `npm run db:seed`. */
export const DEMO_EMAIL = "demo@orcamento-rapido.example";
export const DEMO_PASSWORD = "demo1234";
