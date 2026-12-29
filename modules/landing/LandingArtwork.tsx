import { useRef, useLayoutEffect, type CSSProperties } from "react"
import dayjs from "dayjs"

import { previousDate } from "./calendar"
import { ArtworkMotion } from "./motion/ArtworkMotion"
import { DayNumber } from "./DayNumber"
import styles from "./landing.module.css"
import type { Scene, SceneState } from "./motion/useScene"
import type { Artwork } from "./themes"

export const artworkStyle = ({ width, right, offset, desktop, mobile }: Artwork) =>
  ({
    "--art-width": `${width}cqw`,
    "--art-right": `${right}cqw`,
    "--art-offset": `${offset}cqw`,
    "--art-ratio": `${desktop.width} / ${desktop.height}`,
    "--mobile-ratio": mobile ? `${mobile.width} / ${mobile.height}` : "var(--art-ratio)",
  }) as CSSProperties

type DateProps = {
  surface: Artwork["desktop"]
  date: string
  lunarDates?: Readonly<Record<string, string>>
}

function CalendarDate({ surface, date, lunarDates }: DateProps) {
  if (!surface.print) return null
  const { x, y, scale } = surface.print
  const local = dayjs(date).locale("en")
  const month = local.format(lunarDates ? "MMMM YYYY" : "MMMM").toUpperCase()
  const lunar = lunarDates?.[date]

  return (
    <svg viewBox={`0 0 ${surface.width} ${surface.height}`} aria-hidden textAnchor="middle">
      <g transform={`translate(${x} ${y}) scale(${scale})`}>
        <text
          transform="rotate(0.65) skewX(-7)"
          x="5"
          fill="#101010"
          fontSize={lunarDates ? 20 : 21}
          fontWeight="640"
          letterSpacing={lunarDates ? 8.5 : 10}
        >
          {month}
        </text>
        <DayNumber day={local.date()} festive={!!lunarDates} />
        {lunar && (
          <text
            transform="translate(-17 -2) skewX(-3)"
            className={styles.lunar}
            lang="zh"
            y="245"
            fontSize="42"
            letterSpacing="8"
            fill="#a1100a"
          >
            {lunar}
          </text>
        )}
      </g>
    </svg>
  )
}

function Photograph({ scene }: { scene: Scene }) {
  const host = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const node = host.current
    const { image } = scene
    node?.replaceChildren(image)
    return () => {
      if (node && image.parentNode === node) node.removeChild(image)
    }
  }, [scene])
  return <span ref={host} />
}

function Outgoing({ scene }: { scene: Scene }) {
  const layer = useRef<HTMLDivElement>(null)
  const interrupted = useRef<{ scene: Scene; opacity: number } | null>(null)
  const old = scene.theme.artwork
  useLayoutEffect(() => {
    const node = layer.current
    if (!node?.animate) return
    // On reversal, continue from the fraction already exposed underneath.
    const last = interrupted.current
    const opacity = last && last.scene !== scene ? 1 - last.opacity : 1
    const timing: KeyframeAnimationOptions = {
      duration: 500 * opacity,
      easing: "cubic-bezier(0.4, 0, 0.2, 1)",
      fill: "forwards",
    }
    const fadeOut = node.animate([{ opacity }, { opacity: 0 }], timing)
    const current = node.previousElementSibling
    const fadeIn = current?.animate([{ opacity: 1 - opacity }, { opacity: 1 }], timing)
    // CSS and Web Animations can otherwise start a frame apart at the photo edges.
    const lighting = node
      .closest("[data-mode]")
      ?.getAnimations()
      .find(
        (animation) =>
          "transitionProperty" in animation && animation.transitionProperty === "background-color"
      )
    if (lighting) {
      void lighting.ready
        .then(() => {
          if (lighting.startTime === null || fadeOut.playState === "idle") return
          fadeOut.startTime = lighting.startTime
          if (fadeIn) fadeIn.startTime = lighting.startTime
        })
        .catch(() => {})
    }
    return () => {
      interrupted.current = { scene, opacity: Number(getComputedStyle(node).opacity) }
      fadeIn?.cancel()
      fadeOut.cancel()
    }
  }, [scene])
  return (
    <div ref={layer} className={styles.previous} aria-hidden style={artworkStyle(old)}>
      <Photograph scene={scene} />
      {old.type === "calendar" && (
        <CalendarDate surface={scene.surface} date={scene.date} lunarDates={old.lunarDates} />
      )}
    </div>
  )
}

export function LandingArtwork({ active, previous, off }: SceneState) {
  const artwork = active?.theme.artwork
  return (
    <div className={styles.artwork}>
      {active && artwork && (
        <div className={styles.stage}>
          <div className={styles.current}>
            <div className={styles.still}>
              <Photograph scene={active} />
              {artwork.type === "calendar" && (
                <CalendarDate
                  surface={active.surface}
                  date={active.date}
                  lunarDates={artwork.lunarDates}
                />
              )}
            </div>
            <ArtworkMotion key={active.image.src + active.date} scene={active} off={off}>
              {artwork.type === "calendar" && (
                <CalendarDate
                  surface={active.surface}
                  date={previousDate(active.date)}
                  lunarDates={artwork.lunarDates}
                />
              )}
            </ArtworkMotion>
          </div>
          {previous && !off && <Outgoing scene={previous} />}
          {artwork.type === "calendar" && (
            <time className="sr-only" dateTime={active.date}>
              {dayjs(active.date).format("MMMM D, YYYY")}{" "}
              <span lang="zh">{artwork.lunarDates?.[active.date]}</span>
            </time>
          )}
        </div>
      )}
    </div>
  )
}
