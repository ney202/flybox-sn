"use client";

import { RetryPanel } from "@/components/ui/RetryPanel";

export default function AdminError({ reset }: { error: Error; reset: () => void }) {
  return <RetryPanel reset={reset} />;
}
