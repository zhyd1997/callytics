import { useSyncExternalStore } from "react"
import dayjs from "dayjs"
import Image from "next/image"
import { useTheme } from "next-themes"

import { DayNumber } from "./DayNumber"
import styles from "./landing.module.css"
import type { Artwork } from "./themes"

const mobileQuery = "(max-width: 56rem), (max-aspect-ratio: 5/6)"
const isMobile = () => window.matchMedia(mobileQuery).matches
const subscribe = (refresh: () => void) => {
  const query = window.matchMedia(mobileQuery)
  query.addEventListener("change", refresh)
  return () => query.removeEventListener("change", refresh)
}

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

export function LandingArtwork({ artwork, date }: { artwork: Artwork; date: string | null }) {
  const { resolvedTheme } = useTheme()
  const mode = resolvedTheme === "dark" ? "dark" : "light"
  const small = useSyncExternalStore(subscribe, isMobile, () => false)
  const surface = small && artwork.mobile ? artwork.mobile : artwork.desktop
  const calendar = artwork.type === "calendar"

  return (
    <div className={styles.artwork}>
      {date && resolvedTheme && (
        <>
          <Image
            src={surface[mode]}
            width={surface.width}
            height={surface.height}
            loading="eager"
            fetchPriority="high"
            unoptimized
            alt={calendar ? "" : artwork.alt}
          />

          {calendar && (
            <>
              <time className="sr-only" dateTime={date}>
                {dayjs(date).format("MMMM D, YYYY")}{" "}
                <span lang="zh">{artwork.lunarDates?.[date]}</span>
              </time>
              <CalendarDate surface={surface} date={date} lunarDates={artwork.lunarDates} />
            </>
          )}
        </>
      )}
    </div>
  )
}
