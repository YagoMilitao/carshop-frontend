import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MobileNav } from "./mobile-nav";
import { navLinks } from "./nav-links";

describe("MobileNav", () => {
  it("inicia fechado, com aria-expanded=false e o rótulo de abrir", () => {
    render(<MobileNav />);

    const toggle = screen.getByRole("button", { name: "Abrir menu de navegação" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveAttribute("aria-controls", "mobile-nav-panel");
  });

  it("abre o menu ao clicar no botão hambúrguer (aria-expanded vira true)", async () => {
    const user = userEvent.setup();
    render(<MobileNav />);

    const toggle = screen.getByRole("button", { name: "Abrir menu de navegação" });
    await user.click(toggle);

    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "Fechar menu de navegação" })).toBeInTheDocument();
  });

  it("fecha o menu ao clicar novamente no botão", async () => {
    const user = userEvent.setup();
    render(<MobileNav />);

    const toggle = screen.getByRole("button", { name: "Abrir menu de navegação" });
    await user.click(toggle);
    await user.click(screen.getByRole("button", { name: "Fechar menu de navegação" }));

    expect(screen.getByRole("button", { name: "Abrir menu de navegação" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("renderiza todos os links de navLinks no menu mobile e fecha o menu ao clicar em um link", async () => {
    const user = userEvent.setup();
    render(<MobileNav />);

    await user.click(screen.getByRole("button", { name: "Abrir menu de navegação" }));

    const mobileNav = screen.getByRole("navigation", { name: "Navegação principal (mobile)" });
    navLinks.forEach((link) => {
      const anchor = within(mobileNav).getByRole("link", { name: link.label });
      expect(anchor).toHaveAttribute("href", link.href);
    });

    await user.click(within(mobileNav).getByRole("link", { name: navLinks[0].label }));

    expect(screen.getByRole("button", { name: "Abrir menu de navegação" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("renderiza o trigger como um botão acessível com touch target adequado", () => {
    render(<MobileNav />);

    const toggle = screen.getByRole("button", { name: "Abrir menu de navegação" });
    expect(toggle.tagName).toBe("BUTTON");
    expect(toggle).toHaveAttribute("data-slot", "button");
    expect(toggle.className).toContain("size-11");
  });

  it("renderiza o CTA 'Get a Quote' como link para /#contact e fecha o painel ao clicar", async () => {
    const user = userEvent.setup();
    render(<MobileNav />);

    await user.click(screen.getByRole("button", { name: "Abrir menu de navegação" }));

    const panel = screen.getByRole("navigation", { name: "Navegação principal (mobile)" })
      .parentElement as HTMLElement;
    const cta = within(panel).getByRole("link", { name: "Get a Quote" });

    expect(cta).toHaveAttribute("href", "/#contact");
    expect(cta).not.toHaveAttribute("aria-disabled");

    await user.click(cta);

    expect(screen.getByRole("button", { name: "Abrir menu de navegação" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("com #contact montada, clicar em 'Get a Quote' fecha o painel e foca a seção", async () => {
    const user = userEvent.setup();
    render(
      <>
        <MobileNav />
        <section id="contact" tabIndex={-1} aria-label="Contact section" />
      </>,
    );

    await user.click(screen.getByRole("button", { name: "Abrir menu de navegação" }));
    const panel = screen.getByRole("navigation", { name: "Navegação principal (mobile)" })
      .parentElement as HTMLElement;
    await user.click(within(panel).getByRole("link", { name: "Get a Quote" }));

    expect(screen.getByRole("button", { name: "Abrir menu de navegação" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.getByRole("region", { name: "Contact section" })).toHaveFocus();
  });

  it("renderiza o container do MobileNav oculto a partir de md (md:hidden), visível apenas no mobile", () => {
    const { container } = render(<MobileNav />);

    const wrapper = container.firstElementChild as HTMLElement;
    expect(wrapper.className).toContain("md:hidden");
  });

  it("aplica foco visível acessível (focus-visible:ring) no trigger e nos links do painel mobile", async () => {
    const user = userEvent.setup();
    render(<MobileNav />);

    const toggle = screen.getByRole("button", { name: "Abrir menu de navegação" });
    expect(toggle.className).toContain("focus-visible:ring");

    await user.click(toggle);

    const mobileNav = screen.getByRole("navigation", { name: "Navegação principal (mobile)" });
    within(mobileNav)
      .getAllByRole("link")
      .forEach((link) => {
        expect(link.className).toContain("focus-visible:ring");
      });
  });

  it("fecha o menu com Escape e devolve o foco ao botão", async () => {
    const user = userEvent.setup();
    render(<MobileNav />);
    const toggle = screen.getByRole("button", { name: "Abrir menu de navegação" });

    await user.click(toggle);
    await user.tab();
    await user.keyboard("{Escape}");

    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveFocus();
  });

  it("fecha o menu quando o foco sai dele pelo teclado", async () => {
    const user = userEvent.setup();
    render(
      <>
        <MobileNav />
        <button type="button">fora</button>
      </>,
    );
    const toggle = screen.getByRole("button", { name: "Abrir menu de navegação" });

    await user.click(toggle);
    // links do painel + CTA; o Tab seguinte sai do menu
    for (let i = 0; i < navLinks.length + 1; i += 1) {
      await user.tab();
    }
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    await user.tab();

    expect(screen.getByRole("button", { name: "fora" })).toHaveFocus();
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });
});
