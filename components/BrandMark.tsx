import Image from "next/image"

import styles from "./brand-mark.module.css"

export function BrandMark({
  fade = false,
  className,
}: {
  fade?: boolean
  className?: string
}) {
  return (
    <span className={`${styles.mark} ${fade ? styles.fade : styles.toggle} ${className ?? ""}`}>
      <Image
        src="/logo/callytics-logo-light.png"
        width={80}
        height={80}
        alt=""
        className={styles.light}
      />
      <Image
        src="/logo/callytics-logo-dark.png"
        width={80}
        height={80}
        alt=""
        className={styles.dark}
      />
    </span>
  )
}
