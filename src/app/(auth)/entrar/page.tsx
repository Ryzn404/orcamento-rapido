import type { Metadata } from "next";
import { SignInForm } from "@/components/auth/sign-in-form";
import { showDemoLogin } from "@/lib/demo";

export const metadata: Metadata = { title: "Entrar" };

export default function SignInPage() {
  return <SignInForm showDemo={showDemoLogin()} />;
}
