import { describe, expect, it } from "vitest";
import { HOME_SECTION_IDS } from "@/app/(public)/_lib/home-anchors";
import { navLinks } from "./nav-links";

describe("navLinks", () => {
  it("expõe os 4 links institucionais em inglês apontando para as seções da Home (CARSHOP-174)", () => {
    expect(navLinks).toEqual([
      { href: "/#services", label: "Services", sectionId: "services" },
      { href: "/#our-work", label: "Our Work", sectionId: "our-work" },
      { href: "/#about", label: "About", sectionId: "about" },
      { href: "/#contact", label: "Contact", sectionId: "contact" },
    ]);
  });

  it("só aponta para ids que existem em HOME_SECTION_IDS", () => {
    const knownIds: string[] = Object.values(HOME_SECTION_IDS);

    navLinks.forEach((link) => {
      expect(knownIds).toContain(link.sectionId);
      expect(link.href).toBe(`/#${link.sectionId}`);
    });
  });

  it("não inclui um item de Home/Início (logo já cobre o acesso à home)", () => {
    const labels = navLinks.map((link) => link.label.toLowerCase());

    expect(labels).not.toContain("início");
    expect(labels).not.toContain("home");
  });

  it("não aponta para as páginas institucionais descontinuadas", () => {
    const legacyRoutes = ["/services", "/portfolio", "/about", "/contact"];

    navLinks.forEach((link) => {
      expect(legacyRoutes).not.toContain(link.href);
    });
  });
});
