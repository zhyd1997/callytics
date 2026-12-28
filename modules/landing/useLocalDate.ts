import dayjs from "dayjs"
import { useSyncExternalStore } from "react"

import { untilMidnight } from "./calendar"

const subscribe = (refresh: () => void) => {
  let timer: number
  const sync = () => {
    window.clearTimeout(timer)
    timer = window.setTimeout(sync, untilMidnight(new Date()))
    refresh()
  }
  const visible = () => {
    if (!document.hidden) sync()
  }
  sync()
  window.addEventListener("pageshow", sync)
  window.addEventListener("focus", sync)
  document.addEventListener("visibilitychange", visible)
  document.addEventListener("resume", sync)
  return () => {
    window.clearTimeout(timer)
    window.removeEventListener("pageshow", sync)
    window.removeEventListener("focus", sync)
    document.removeEventListener("visibilitychange", visible)
    document.removeEventListener("resume", sync)
  }
}

const today = () => dayjs().format("YYYY-MM-DD")
const serverDate = () => null

export const useLocalDate = () => useSyncExternalStore(subscribe, today, serverDate)
