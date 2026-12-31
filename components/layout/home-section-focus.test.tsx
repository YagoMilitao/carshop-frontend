import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import { HomeSectionFocus } from "./home-section-focus"

describe("HomeSectionFocus", () => {
  let initialUrl: string

  beforeEach(() => {
    initialUrl = window.location.href
  })

  afterEach(() => {
    window.history.replaceState(null, "", initialUrl)
  })

  it.each(["services", "about", "our-work"])("foca # %s ao chegar à Home", (id) => {
    window.history.replaceState(null, "", "/#" + id)
    render(
      <>
        <HomeSectionFocus />
        <section id={id} tabIndex={-1} aria-label="Destino" />
      </>,
    )
    expect(screen.getByRole("region", { name: "Destino" })).toHaveFocus()
  })

  it("acompanha mudanças de hash e preserva o foco dentro da seção", () => {
    window.history.replaceState(null, "", "/")
    render(
      <>
        <HomeSectionFocus />
        <section id="about" tabIndex={-1} aria-label="Destino">
          <button>Dentro</button>
        </section>
      </>,
    )
    const button = screen.getByRole("button", { name: "Dentro" })
    button.focus()
    window.history.replaceState(null, "", "/#about")
    fireEvent(window, new HashChangeEvent("hashchange"))
    expect(button).toHaveFocus()
  })

  it("não move o foco para hashes desconhecidos", () => {
    window.history.replaceState(null, "", "/#unknown")
    render(
      <>
        <HomeSectionFocus />
        <section id="about" tabIndex={-1} aria-label="Destino" />
      </>,
    )
    expect(screen.getByRole("region", { name: "Destino" })).not.toHaveFocus()
  })
})
