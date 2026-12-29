import assert from "node:assert/strict"
import test from "node:test"

import {
  motionPreview,
  previousDate,
  resolvePreview,
  resolveTheme,
  shouldPlay,
  untilMidnight,
} from "./calendar"
import { defaultTheme, seasonalThemes, type LandingTheme } from "./themes"

test("one-off dates, inclusive holiday boundaries and lunar labels", () => {
  assert.equal(resolveTheme("2027-02-04"), defaultTheme)
  assert.equal(resolveTheme("2027-02-05").id, "year-of-the-goat")
  for (const [offset, digit] of Array.from("一二三四五六七").entries()) {
    const date = `2027-02-${String(offset + 6).padStart(2, "0")}`
    const { id, artwork } = resolveTheme(date)
    assert.equal(id, "lunar-new-year")
    assert.equal(artwork.type, "calendar")
    assert.equal(artwork.lunarDates?.[date], `正月初${digit}`)
  }
  for (const date of ["2027-02-13", "2028-02-05", "2028-02-06", "2028-02-29"]) {
    assert.equal(resolveTheme(date), defaultTheme)
  }
})

test("annual ranges can wrap around January and match multiple rules", () => {
  const event: LandingTheme = {
    ...defaultTheme,
    id: "annual",
    rules: [
      { type: "annual", start: "12-31", end: "01-03" },
      { type: "annual", start: "02-28", end: "03-01" },
    ],
  }
  for (const date of ["2027-12-31", "2028-01-01", "2029-01-03", "2028-02-29"]) {
    assert.equal(resolveTheme(date, [event]), event)
  }
  for (const date of ["2028-01-04", "2027-12-30", "2028-03-02"]) {
    assert.equal(resolveTheme(date, [event]), defaultTheme)
  }
})

test("priority, disabled entries and stable ordering for ties", () => {
  const event: LandingTheme = {
    ...defaultTheme,
    id: "overlap",
    priority: 50,
    rules: [{ type: "range", start: "2026-12-31", end: "2027-02-12" }],
  }
  const date = "2027-02-05"
  assert.equal(resolveTheme(date, [...seasonalThemes, event]), event)
  assert.equal(
    resolveTheme(date, [{ ...event, enabled: false }, ...seasonalThemes]).id,
    "year-of-the-goat"
  )
  assert.equal(resolveTheme(date, [event, { ...event, id: "tie" }]), event)
  assert.equal(resolveTheme(date, []), defaultTheme)
})

test("previews validate local civil dates and ignore unknown theme IDs", () => {
  const today = "2028-02-29"
  for (const date of ["2027-02-29", "2027-02-30", "2027-2-6", "2027-13-01", "2027-02-06Z", ""]) {
    assert.deepEqual(resolvePreview(`?theme=missing&date=${date}`, today), {
      date: today,
      theme: defaultTheme,
    })
  }
  assert.equal(resolvePreview("?theme=lunar-new-year", today).date, "2027-02-06")
  assert.equal(resolvePreview("?date=2024-02-29", today).date, "2024-02-29")
  assert.equal(resolvePreview("?theme=unknown&date=2027-02-05", today).theme.id, "year-of-the-goat")
  assert.equal(resolvePreview("?theme=default&date=2027-02-06", today).theme, defaultTheme)
})

test("timer targets the next local midnight, including leap and year boundaries", () => {
  for (const date of [new Date(2028, 1, 28), new Date(2028, 1, 29), new Date(2028, 11, 31)]) {
    date.setHours(23, 59, 59, 950)
    assert.equal(untilMidnight(date), 50)
  }
})

test("DST transitions use civil midnight instead of adding 24 hours", () => {
  const previous = process.env.TZ
  try {
    process.env.TZ = "America/New_York"
    assert.equal(untilMidnight(new Date(2027, 2, 14)), 23 * 3600000)
    assert.equal(untilMidnight(new Date(2027, 10, 7)), 25 * 3600000)
  } finally {
    if (previous === undefined) delete process.env.TZ
    else process.env.TZ = previous
  }
})

test("turns use the preceding local date without inventing lunar labels", () => {
  for (const [day, yesterday] of [
    ["2027-01-01", "2026-12-31"],
    ["2028-03-01", "2028-02-29"],
    ["2027-03-01", "2027-02-28"],
    ["2027-03-15", "2027-03-14"],
    ["2027-11-08", "2027-11-07"],
  ])
    assert.equal(previousDate(day), yesterday)
  const { artwork } = resolveTheme("2027-02-06")
  assert.equal(artwork.type, "calendar")
  assert.equal(artwork.lunarDates?.[previousDate("2027-02-06")], undefined)
  assert.equal(artwork.lunarDates?.[previousDate("2027-02-07")], "正月初一")
})

test("playback distinguishes new sessions, daily turns and seasonal changes", () => {
  const scene = (date: string) => ({ date, theme: resolveTheme(date) })
  const ordinary = scene("2027-02-04")
  const card = scene("2027-02-05")
  const lunar = scene("2027-02-06")
  assert.equal(shouldPlay(undefined, ordinary.theme, ordinary.date, true), true)
  assert.equal(shouldPlay(undefined, ordinary.theme, ordinary.date, false), false)
  assert.equal(shouldPlay(ordinary, ordinary.theme, ordinary.date, true), false)
  assert.equal(shouldPlay(ordinary, card.theme, card.date, false), true)
  assert.equal(shouldPlay(card, lunar.theme, lunar.date, false), false)
  assert.equal(shouldPlay(ordinary, lunar.theme, lunar.date, false), false)
  assert.equal(shouldPlay(lunar, lunar.theme, "2027-02-07", false), true)
  assert.equal(shouldPlay(lunar, ordinary.theme, "2027-02-13", false), false)
  assert.equal(shouldPlay(ordinary, ordinary.theme, "2028-01-01", false), true)
})

test("preview motion flags are an allowlist", () => {
  assert.equal(motionPreview("?motion=replay&theme=default"), "replay")
  assert.equal(motionPreview("?date=2027-02-05&motion=off"), "off")
  for (const search of ["", "?motion=", "?motion=ON", "?motion=0"]) {
    assert.equal(motionPreview(search), undefined)
  }
})
