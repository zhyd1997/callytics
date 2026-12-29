import dayjs from "dayjs"

import { defaultTheme, seasonalThemes, type Activation, type LandingTheme } from "./themes"

const matches = (date: string, rule: Activation) => {
  if (rule.type === "exact") return date === rule.date
  if (rule.type === "range") return date >= rule.start && date <= rule.end

  const monthDay = date.slice(5)
  return rule.start <= rule.end
    ? monthDay >= rule.start && monthDay <= rule.end
    : monthDay >= rule.start || monthDay <= rule.end
}

// Zero-padded local dates sort chronologically. Earlier entries win ties.
export const resolveTheme = (date: string, themes = seasonalThemes) => {
  let winner: LandingTheme | undefined
  for (const theme of themes) {
    if (!theme.enabled || (winner && theme.priority <= winner.priority)) continue
    if (theme.rules.some((rule) => matches(date, rule))) winner = theme
  }
  return winner ?? defaultTheme
}

export const resolvePreview = (search: string, today: string) => {
  const params = new URLSearchParams(search)
  const theme = [defaultTheme, ...seasonalThemes].find(({ id }) => id === params.get("theme"))
  const input = params.get("date")
  const first = theme?.rules[0]
  const sample =
    first?.type === "exact" ? first.date : first?.type === "range" ? first.start : today
  const date =
    input && /^\d{4}-\d{2}-\d{2}$/.test(input) && dayjs(input).format("YYYY-MM-DD") === input
      ? input
      : sample
  return { date, theme: theme ?? resolveTheme(date) }
}

export const untilMidnight = (now: Date) => {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  return next.getTime() - now.getTime()
}

export const previousDate = (date: string) => dayjs(date).subtract(1, "day").format("YYYY-MM-DD")

export const motionPreview = (search: string) => {
  const mode = new URLSearchParams(search).get("motion")
  return mode === "off" || mode === "replay" ? mode : undefined
}

export const shouldPlay = (
  previous: { theme: LandingTheme; date: string } | undefined,
  theme: LandingTheme,
  date: string,
  entrance: boolean
) => {
  if (!previous) return entrance
  if (previous.theme.id !== theme.id) return theme.artwork.type === "paper-cut"
  return previous.date !== date && theme.artwork.type === "calendar"
}
