"use client";

import { LoadError } from "@/modules/dashboard/overview/LoadError";

export default function DemoError({ reset }: { reset: () => void }) {
  return <LoadError retry={reset} />;
}
