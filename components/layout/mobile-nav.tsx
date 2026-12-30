"use client"

import { useEffect, useRef, useState } from "react"
import { LuMenu, LuX } from "react-icons/lu"
import { cn } from "@/lib/utils"
import { navLinks } from "./nav-links"
import { SectionAnchorLink } from "./section-anchor-link"
import { Button } from "@/components/ui/button"
import { ContactAnchorLink } from "@/components/contact/contact-anchor-link"

export function MobileNav() {
  const [isOpen, setIsOpen] = useState(false)

  const navRef = useRef<HTMLDivElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!isOpen) return

    function handleKeyDown(event: KeyboardEvent) {
      const nav = navRef.current
      if (
        event.key !== "Escape" ||
        !nav ||
        !(event.target instanceof Node) ||
        !nav.contains(event.target)
      ) {
        return
      }

      setIsOpen(false)
      toggleRef.current?.focus()
    }

    function handleFocusIn(event: FocusEvent) {
      const nav = navRef.current
      if (nav && event.target instanceof Node && !nav.contains(event.target)) {
        setIsOpen(false)
      }
    }

    document.addEventListener("keydown", handleKeyDown)
    document.addEventListener("focusin", handleFocusIn)

    return () => {
      document.removeEventListener("keydown", handleKeyDown)
      document.removeEventListener("focusin", handleFocusIn)
    }
  }, [isOpen])

  return (
    <div ref={navRef} className="md:hidden">
      <Button
        ref={toggleRef}
        type="button"
        variant="ghost"
        size="icon"
        className="size-11"
        aria-expanded={isOpen}
        aria-controls="mobile-nav-panel"
        aria-label={isOpen ? "Fechar menu de navegação" : "Abrir menu de navegação"}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        {isOpen ? <LuX className="size-6" aria-hidden="true" /> : <LuMenu className="size-6" aria-hidden="true" />}
      </Button>

      <div
        id="mobile-nav-panel"
        className={cn(
          "absolute inset-x-0 top-full z-50 origin-top border-b border-border bg-background shadow-md transition-all",
          isOpen ? "block" : "hidden",
        )}
      >
        <nav aria-label="Navegação principal (mobile)">
          <ul className="flex flex-col gap-1 p-4">
            {navLinks.map((link) => (
              <li key={link.href}>
                <SectionAnchorLink
                  sectionId={link.sectionId}
                  onClick={() => setIsOpen(false)}
                  className="block rounded-lg px-3 py-3 text-sm font-medium text-foreground outline-hidden hover:bg-muted focus-visible:ring-3 focus-visible:ring-focus-ring"
                >
                  {link.label}
                </SectionAnchorLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="border-t border-border p-4">
          <Button asChild variant="default" className="w-full">
            <ContactAnchorLink onClick={() => setIsOpen(false)}>
              Get a Quote
            </ContactAnchorLink>
          </Button>
        </div>
      </div>
    </div>
  )
}
