import type { Metadata } from "next";
import { SignInForm } from "@/components/auth/sign-in-form";

export const metadata: Metadata = { title: "Entrar" };

export default function SignInPage() {
  return <SignInForm showDemo={process.env.SHOW_DEMO_LOGIN !== "false"} />;
}
