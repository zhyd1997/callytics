import assert from "node:assert/strict"
import test from "node:test"

import { resolvePreview, resolveTheme, untilMidnight } from "./calendar"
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
