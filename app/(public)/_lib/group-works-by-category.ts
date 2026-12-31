import type { Work } from "@/lib/api/works"

export type ServiceCategory = {
  key: string
  label: string
}

function collapseWhitespace(value: string): string {
  return value.normalize("NFC").trim().replace(/\s+/g, " ")
}

/**
 * Agrupa works pela `category` real da API (CARSHOP-147).
 *
 * Normalização conservadora: NFC + trim + espaços colapsados +
 * lower-case; sem stemming nem sinônimos, acentos preservados. O label
 * exibido é o da primeira ocorrência (sem alterar caixa) e a ordem é a de
 * primeira aparição na ordem da API. Categorias vazias são descartadas.
 */
export function groupWorksByCategory(
  works: readonly Work[],
): ServiceCategory[] {
  const groups = new Map<string, ServiceCategory>()

  for (const work of works) {
    const label = collapseWhitespace(work.category)

    if (label === "") {
      continue
    }

    const key = label.toLocaleLowerCase("pt-BR")

    if (!groups.has(key)) {
      groups.set(key, { key, label })
    }
  }

  return Array.from(groups.values())
}
