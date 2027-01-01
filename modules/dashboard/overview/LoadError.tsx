"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { BrandMark } from "@/components/BrandMark";
import { SITE_CONFIG } from "@/constants/site";
import { signIn } from "@/lib/auth/sign-in";
import { toast } from "sonner";
import s from "./overview.module.css";

export function LoadError({
  reconnect,
  limited,
  retry,
  embedded = false,
}: {
  reconnect?: boolean;
  limited?: boolean;
  retry?: () => void;
  embedded?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const message = (
      <main id={embedded ? undefined : "content"} className="mx-auto max-w-lg space-y-6 px-5 py-28" role="alert">
        <h1 className="font-serif text-4xl">Couldn’t load your dashboard</h1>
        <p>
          {reconnect
            ? "Reconnect Cal.com and check that Callytics can read your profile and bookings."
            : limited
              ? "Cal.com is receiving too many requests. Please try again later."
              : "We couldn’t verify the complete meeting list. Please try again."}
        </p>
        <div className="flex flex-wrap items-center gap-5">
          {reconnect && (
            <button
              className={s.join}
              onClick={async () => {
                try {
                  if ((await signIn()).error) throw new Error();
                } catch {
                  toast.error("Couldn’t reconnect to Cal.com.");
                }
              }}
            >
              Reconnect Cal.com
            </button>
          )}
          <button
            className="min-h-11 underline"
            disabled={pending}
            onClick={() =>
              start(() => {
                router.refresh();
                retry?.();
              })
            }
          >
            {pending ? "Loading…" : "Try again"}
          </button>
          <Link href="/" className="inline-flex min-h-11 items-center">
            Home
          </Link>
        </div>
      </main>
  );

  if (embedded) return message;

  return (
    <div className={s.page} data-overview="">
      <header className={s.header}>
        <div className={s.headerInner}>
          <Link href="/" className={s.brand}>
            <BrandMark />
            {SITE_CONFIG.name}
          </Link>
        </div>
      </header>
      {message}
    </div>
  );
}
