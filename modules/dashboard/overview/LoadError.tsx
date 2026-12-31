"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { signIn } from "@/lib/auth/sign-in";
import { toast } from "sonner";
import s from "./overview.module.css";

export function LoadError({
  reconnect,
  limited,
  retry,
}: {
  reconnect?: boolean;
  limited?: boolean;
  retry?: () => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <main className={s.page} data-overview="">
      <section className="mx-auto max-w-lg space-y-6 px-5 py-28" role="alert">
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
          <Link href="/">Home</Link>
        </div>
      </section>
    </main>
  );
}
