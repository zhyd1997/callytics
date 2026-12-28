export type Activation =
  | { type: "exact"; date: string }
  | { type: "range" | "annual"; start: string; end: string }

type Palette = {
  background: string
  foreground: string
  secondary: string
  button: string
  buttonText: string
  lightSource: string
  table: string
}

type Copy = {
  headline: [string, string]
  description: [string, string]
  arrow: "right" | "up-right"
}

type Surface = {
  width: number
  height: number
  light: string
  dark: string
  // Origin at the month baseline, in the source image's coordinate space.
  print?: { x: number; y: number; scale: number }
}

export type Artwork = {
  desktop: Surface
  mobile?: Surface
  width: number
  right: number
  offset: number
} & (
  | { type: "paper-cut"; alt: string }
  | { type: "calendar"; lunarDates?: Readonly<Record<string, string>> }
)

export type LandingTheme = {
  id: string
  enabled: boolean
  priority: number
  rules: readonly Activation[]
  light: Palette
  dark: Palette
  artwork: Artwork
  copy?: Partial<Copy>
}

export const defaultCopy: Copy = {
  headline: ["Your bookings,", "at a glance."],
  description: ["Track booking trends and time spent in meetings", "with analytics for Cal.com."],
  arrow: "right",
}

const light = {
  background: "#fdfaf9",
  foreground: "#050505",
  secondary: "#39393b",
  button: "#030303",
  buttonText: "#fff",
  lightSource: "transparent",
  table: "transparent",
}
const dark = {
  background: "#121213",
  foreground: "#faf4eb",
  secondary: "#c9c2bb",
  button: "#faf3e9",
  buttonText: "#101010",
  lightSource: "#222020",
  table: "#383433",
}
const festiveDark = {
  ...dark,
  background: "#160f0d",
  lightSource: "#31211b",
  table: "#39261e",
}

const surface = (
  folder: string,
  width: number,
  height: number,
  print?: Surface["print"]
): Surface => ({
  width,
  height,
  print,
  light: `/landing/${folder}light.webp`,
  dark: `/landing/${folder}dark.webp`,
})

export const defaultTheme: LandingTheme = {
  id: "default",
  enabled: true,
  priority: 0,
  rules: [],
  light,
  dark,
  artwork: {
    type: "calendar",
    desktop: surface("default/", 799, 680, { x: 415, y: 264, scale: 1 }),
    mobile: surface("default/mobile-", 602, 550, { x: 308, y: 190, scale: 0.94 }),
    width: 58.55,
    right: -8,
    offset: 1.3,
  },
}

export const seasonalThemes: readonly LandingTheme[] = [
  {
    id: "year-of-the-goat",
    enabled: true,
    priority: 20,
    rules: [{ type: "exact", date: "2027-02-05" }],
    light: { ...light, background: "#fdf6f1" },
    dark: { ...festiveDark, table: "#2b1915" },
    copy: {
      headline: ["A new year.", "Time to reflect."],
      description: ["See your busiest days and", "meeting hours with Cal.com."],
      arrow: "up-right",
    },
    artwork: {
      type: "paper-cut",
      alt: "A paper-cut goat leaping over red clouds and a gold moon, 2027",
      desktop: surface("year-of-the-goat/", 1034, 761),
      mobile: surface("year-of-the-goat/mobile-", 602, 577),
      width: 73.65,
      right: -6.4,
      offset: 0.15,
    },
  },
  {
    id: "lunar-new-year",
    enabled: true,
    priority: 10,
    rules: [{ type: "range", start: "2027-02-06", end: "2027-02-12" }],
    light: { ...light, background: "#fdf8f5", secondary: "#242222" },
    dark: festiveDark,
    artwork: {
      type: "calendar",
      desktop: surface("lunar-new-year/", 900, 752, { x: 491, y: 223, scale: 1 }),
      mobile: surface("lunar-new-year/mobile-", 602, 582, { x: 315, y: 151, scale: 0.795 }),
      width: 65.45,
      right: -7.55,
      offset: 0.55,
      // https://www.hko.gov.hk/en/gts/time/calendar/pdf/files/2027e.pdf
      lunarDates: {
        "2027-02-06": "正月初一",
        "2027-02-07": "正月初二",
        "2027-02-08": "正月初三",
        "2027-02-09": "正月初四",
        "2027-02-10": "正月初五",
        "2027-02-11": "正月初六",
        "2027-02-12": "正月初七",
      },
    },
  },
]
