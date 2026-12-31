"use client"

import { useEffect } from "react"
import { HOME_SECTION_IDS } from "@/app/(public)/_lib/home-anchors"

const focusableSections = new Set<string>([
  HOME_SECTION_IDS.services,
  HOME_SECTION_IDS.ourWork,
  HOME_SECTION_IDS.about,
])

export function HomeSectionFocus() {
  useEffect(() => {
    function focusDestination() {
      if (window.location.pathname !== "/") return
      const id = window.location.hash.slice(1)
      if (!focusableSections.has(id)) return

      const section = document.getElementById(id)
      if (!section || section.contains(document.activeElement)) return
      section.focus({ preventScroll: true })
    }

    focusDestination()
    window.addEventListener("hashchange", focusDestination)
    window.addEventListener("popstate", focusDestination)
    return () => {
      window.removeEventListener("hashchange", focusDestination)
      window.removeEventListener("popstate", focusDestination)
    }
  }, [])

  return null
}
