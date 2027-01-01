import { Suspense } from "react";
import { DemoApp } from "./DemoApp";
import { DemoFallback } from "./DemoFallback";

export default function DemoPage() {
  return (
    <Suspense fallback={<DemoFallback />}>
      <DemoApp />
    </Suspense>
  );
}
