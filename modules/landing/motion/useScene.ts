import { useEffect, useState, useSyncExternalStore } from "react"
import { useTheme } from "next-themes"

import { motionPreview, shouldPlay } from "../calendar"
import type { LandingTheme } from "../themes"

const media = (query: string) => ({
  subscribe(refresh: () => void) {
    const list = window.matchMedia(query)
    list.addEventListener("change", refresh)
    return () => list.removeEventListener("change", refresh)
  },
  matches: () => window.matchMedia(query).matches,
})

const mobile = media("(max-width: 56rem), (max-aspect-ratio: 5/6)")
const reduced = media("(prefers-reduced-motion: reduce)")
const sessionKey = "callytics:artwork-played"
let played = false

const firstVisit = () => {
  if (played) return false
  played = true
  try {
    if (sessionStorage.getItem(sessionKey)) return false
    sessionStorage.setItem(sessionKey, "1")
  } catch {
    // Private browsing may only allow in-memory state.
  }
  return true
}

export type Scene = {
  theme: LandingTheme
  mode: "light" | "dark"
  surface: LandingTheme["artwork"]["desktop"]
  date: string
  image: HTMLImageElement
  play: boolean
}

type Display = { active: Scene; previous?: Scene }

const decode = async (src: string, artwork: LandingTheme["artwork"]) => {
  const image = new Image()
  image.fetchPriority = "high"
  image.alt = artwork.type === "calendar" ? "" : artwork.alt
  image.src = src
  await image.decode()
  image.width = image.naturalWidth
  image.height = image.naturalHeight
  return image
}

export function useScene(theme: LandingTheme, date: string | null) {
  const { resolvedTheme } = useTheme()
  const small = useSyncExternalStore(mobile.subscribe, mobile.matches, () => false)
  const reduce = useSyncExternalStore(reduced.subscribe, reduced.matches, () => false)
  const preview =
    process.env.NODE_ENV === "development" && date
      ? motionPreview(window.location.search)
      : undefined
  const off = reduce || preview === "off"
  const [display, setDisplay] = useState<Display>()
  const active = display?.active
  const mode = resolvedTheme === "dark" ? "dark" : "light"
  const { artwork } = theme
  const surface = small && artwork.mobile ? artwork.mobile : artwork.desktop

  useEffect(() => {
    if (!date || !resolvedTheme) return
    const same = active?.theme === theme && active.surface === surface && active.mode === mode
    if (same && active.date === date) return

    let cancelled = false
    const load = async () => {
      let image: HTMLImageElement
      try {
        image = same ? active.image : await decode(surface[mode], artwork)
      } catch {
        if (cancelled || active?.theme === theme) {
          if (!cancelled && active && active.date !== date) {
            setDisplay({ active: { ...active, date, play: false } })
          }
          return
        }
        try {
          image = await decode(surface[mode === "dark" ? "light" : "dark"], artwork)
        } catch {
          if (!cancelled && active && active.date !== date) {
            setDisplay({ active: { ...active, date, play: false } })
          }
          return
        }
      }
      // Let next-themes remove its temporary global transition suppression.
      if (active && !same && !off) await new Promise((resolve) => setTimeout(resolve, 16))
      if (cancelled) return
      const play = shouldPlay(
        active,
        theme,
        date,
        !active && (preview ? preview === "replay" : firstVisit())
      )
      setDisplay({
        active: { theme, mode, surface, date, image, play: !off && play },
        previous:
          !off && active && (active.theme !== theme || active.mode !== mode) ? active : undefined,
      })
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [date, theme, surface, resolvedTheme, mode, active, artwork, off, preview])

  useEffect(() => {
    if (!display?.previous) return
    const timer = window.setTimeout(() => setDisplay({ active: display.active }), off ? 0 : 520)
    return () => window.clearTimeout(timer)
  }, [display, off])

  return { ...display, off }
}

export type SceneState = ReturnType<typeof useScene>
