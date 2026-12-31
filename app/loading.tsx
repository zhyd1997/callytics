import { BrandMark } from "@/components/BrandMark"
import { SITE_CONFIG } from "@/constants/site"

export default function Loading() {
  return (
    <main id="content" className="flex min-h-svh items-center justify-center bg-background px-6">
      <div className="flex flex-col items-center gap-4" role="status">
        <div className="flex items-center gap-2 text-3xl font-extrabold tracking-[-0.045em]">
          <BrandMark />
          {SITE_CONFIG.name}
        </div>
        <p className="text-sm text-muted-foreground">Loading…</p>
      </div>
    </main>
  )
}
