"use client"

import { useRef, useEffect, useState, type CSSProperties } from "react"
import { toast } from "sonner"

import { authClient } from "@/lib/auth-client"
import { signIn } from "@/lib/auth/sign-in"

import { resolvePreview, resolveTheme } from "./calendar"
import { Footer } from "./Footer"
import { Hero } from "./Hero"
import { LandingHeader } from "./LandingHeader"
import styles from "./landing.module.css"
import { defaultTheme, type LandingTheme } from "./themes"
import { useScene } from "./motion/useScene"
import { useLocalDate } from "./useLocalDate"

const palette = (mode: "light" | "dark", colors: LandingTheme["light"]) =>
  Object.fromEntries(Object.entries(colors).map(([key, value]) => [`--${mode}-${key}`, value]))

const themeStyle = ({ light, dark, artwork }: LandingTheme) =>
  ({
    ...palette("light", light),
    ...palette("dark", dark),
    "--art-width": `${artwork.width}cqw`,
    "--art-right": `${artwork.right}cqw`,
    "--art-offset": `${artwork.offset}cqw`,
    "--art-ratio": `${artwork.desktop.width} / ${artwork.desktop.height}`,
    "--mobile-ratio": artwork.mobile
      ? `${artwork.mobile.width} / ${artwork.mobile.height}`
      : "var(--art-ratio)",
  } as CSSProperties)

export type Access = {
  signedIn: boolean
  pending: boolean
  connecting: boolean
  connect: () => Promise<void>
}

export function App({ className }: { className: string }) {
  const today = useLocalDate()
  const { date, theme: target } =
    process.env.NODE_ENV === "development" && today
      ? resolvePreview(window.location.search, today)
      : { date: today, theme: today ? resolveTheme(today) : defaultTheme }

  const scene = useScene(target, date)
  const theme = scene.active?.theme ?? target
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (scene.off && root.current) root.current.dataset.entered = "true"
  }, [scene.off])
  const { data, isPending, error } = authClient.useSession()
  const [connecting, setConnecting] = useState(false)
  const connect = async () => {
    setConnecting(true)
    try {
      const result = await signIn()
      if (result.error) throw result.error
    } catch {
      toast.error("Couldn’t connect to Cal.com. Please try again.")
    } finally {
      setConnecting(false)
    }
  }
  const access = { signedIn: !!data && !error, pending: isPending, connecting, connect }

  return (
    <div
      className={`${styles.page} ${className}`}
      ref={root}
      data-landing-theme={theme.id}
      data-mode={scene.active?.mode}
      data-motion={scene.off ? "off" : undefined}
      data-artwork={theme.artwork.type}
      style={themeStyle(theme)}
    >
      <div className={styles.container}>
        <LandingHeader access={access} />
        <Hero theme={theme} scene={scene} access={access} />
        <Footer year={date?.slice(0, 4)} />
      </div>
    </div>
  )
}
