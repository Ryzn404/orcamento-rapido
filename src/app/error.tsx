"use client";

import { ErrorMessage } from "@/components/error-message";

export default function RootError({ retry }: { retry: () => void }) {
  return (
    <main className="flex flex-1 flex-col">
      <ErrorMessage retry={retry} />
    </main>
  );
}
