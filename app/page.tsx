import { Inter } from "next/font/google"

import { App } from "@/modules/landing/App"

const sans = Inter({ subsets: ["latin"] })

export default function Home() {
  return <App className={sans.className} />
}
