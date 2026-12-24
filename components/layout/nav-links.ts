import { HOME_SECTION_IDS } from "@/app/(public)/_lib/home-anchors"

export interface NavLink {
  href: string
  label: string
  /** `id` da seção da Home para onde o link rola (CARSHOP-174). */
  sectionId: string
}

export const navLinks: NavLink[] = [
  { href: `/#${HOME_SECTION_IDS.services}`, label: "Services", sectionId: HOME_SECTION_IDS.services },
  { href: `/#${HOME_SECTION_IDS.ourWork}`, label: "Our Work", sectionId: HOME_SECTION_IDS.ourWork },
  { href: `/#${HOME_SECTION_IDS.about}`, label: "About", sectionId: HOME_SECTION_IDS.about },
  { href: `/#${HOME_SECTION_IDS.contact}`, label: "Contact", sectionId: HOME_SECTION_IDS.contact },
]
