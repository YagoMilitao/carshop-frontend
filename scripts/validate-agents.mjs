#!/usr/bin/env node
// Valida que o setup do workflow de agentes (CARSHOP-98, CARSHOP-175) está
// completo: CLAUDE.md com o gate de Plan Mode, os 10 subagentes em
// .claude/agents/ (os somente-leitura sem Write/Edit/NotebookEdit em `tools`), as 18 regras em docs/rules/, docs/agents/workflow.md e as
// 4 skills de entrada em .claude/skills/.
// Uso: node scripts/validate-agents.mjs [raiz-do-repo]
// A raiz opcional existe para os testes (scripts/validate-agents.test.ts)
// validarem repositórios de fixture; sem argumento, valida este repositório.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const defaultRootDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const rootDir = process.argv[2] ? path.resolve(process.argv[2]) : defaultRootDir;

const requiredAgents = [
  "task-reader",
  "spec-writer",
  "knowledge-reader",
  "architect",
  "plan-writer",
  "developer",
  "tester",
  "reviewer",
  "task-manager",
  "knowledge-manager",
];

const requiredRules = [
  "architecture",
  "nextjs",
  "react",
  "typescript",
  "routing",
  "rendering",
  "api",
  "auth",
  "state-query",
  "forms",
  "ui-design-system",
  "accessibility",
  "responsive",
  "seo",
  "testing",
  "security",
  "branching",
  "spec-security",
];

const requiredSkills = [
  "carshop-plan",
  "carshop-implement",
  "carshop-test",
  "carshop-review",
];

const requiredDocs = ["docs/agents/workflow.md"];

// O gate de Plan Mode precisa estar no CLAUDE.md (sessão principal), não só
// em docs/agents/workflow.md — ver CARSHOP-175 AC-10.
const planModeGateHeading = /^#{2,3} Plan Mode gate\b/m;

// Agentes somente-leitura: a restrição é estrutural (sem Write/Edit/NotebookEdit
// no frontmatter `tools`), não apenas uma instrução no corpo do agente.
const readOnlyAgents = ["architect", "reviewer", "task-reader", "knowledge-reader"];
const writeTools = ["Write", "Edit", "NotebookEdit"];

// Retorna os campos não vazios do frontmatter, ou null se o bloco
// `---` ... `---` não existir/não fechar. Um campo escrito como lista YAML
// em bloco (`tools:` seguido de linhas `  - Write`) vira "Read, Write", para
// que a checagem de somente-leitura não seja contornada pela forma de lista.
const parseFrontmatter = (content) => {
  const lines = content.split(/\r?\n/);
  if (lines[0] !== "---") {
    return null;
  }

  const fields = new Map();
  let currentKey = null;

  for (const line of lines.slice(1)) {
    if (line === "---") {
      return fields;
    }

    const listItem = /^\s+-\s+(.*)$/.exec(line);
    if (listItem !== null && currentKey !== null) {
      const item = listItem[1].trim();
      const previous = fields.get(currentKey);
      fields.set(currentKey, previous === undefined ? item : `${previous}, ${item}`);
      continue;
    }

    const separatorIndex = line.indexOf(":");
    if (separatorIndex === -1 || /^\s/.test(line)) {
      continue;
    }

    currentKey = line.slice(0, separatorIndex).trim();
    const value = line.slice(separatorIndex + 1).trim();
    if (value !== "") {
      fields.set(currentKey, value);
    }
  }

  return null;
};

// Normaliza `tools` nas formas inline (`Read, Write`), lista em fluxo
// (`[Read, Write]`) e lista em bloco, removendo aspas.
const parseTools = (value) =>
  (value ?? "")
    .replace(/^\[|\]$/g, "")
    .split(",")
    .map((tool) => tool.trim().replace(/^["']|["']$/g, ""))
    .filter((tool) => tool !== "");

const hasRequiredFrontmatter = (fields) =>
  fields !== null && fields.has("name") && fields.has("description");

const errors = [];

const claudeMdPath = path.join(rootDir, "CLAUDE.md");
if (!existsSync(claudeMdPath)) {
  errors.push("CLAUDE.md não encontrado na raiz do repositório.");
} else if (!planModeGateHeading.test(readFileSync(claudeMdPath, "utf8"))) {
  errors.push('CLAUDE.md sem a seção "Plan Mode gate".');
}

const checkFrontmatterFile = (relativePath, label) => {
  const filePath = path.join(rootDir, relativePath);
  if (!existsSync(filePath)) {
    errors.push(`${label} ausente: ${relativePath}`);
    return null;
  }
  const fields = parseFrontmatter(readFileSync(filePath, "utf8"));
  if (!hasRequiredFrontmatter(fields)) {
    errors.push(
      `${label} ${relativePath} sem frontmatter válido (name/description).`,
    );
    return null;
  }
  return fields;
};

for (const agent of requiredAgents) {
  const relativePath = `.claude/agents/${agent}.md`;
  const fields = checkFrontmatterFile(relativePath, "Agente");
  if (fields === null || !readOnlyAgents.includes(agent)) {
    continue;
  }

  const tools = parseTools(fields.get("tools"));
  const forbidden = writeTools.filter((tool) => tools.includes(tool));
  if (forbidden.length > 0) {
    errors.push(
      `Agente somente-leitura ${relativePath} declara ${forbidden.join(", ")} em tools.`,
    );
  }
}

for (const skill of requiredSkills) {
  checkFrontmatterFile(`.claude/skills/${skill}/SKILL.md`, "Skill");
}

for (const doc of requiredDocs) {
  if (!existsSync(path.join(rootDir, doc))) {
    errors.push(`Documento ausente: ${doc}`);
  }
}

for (const rule of requiredRules) {
  const filePath = path.join(rootDir, "docs", "rules", `${rule}.md`);
  if (!existsSync(filePath)) {
    errors.push(`Regra ausente: docs/rules/${rule}.md`);
  }
}

if (errors.length > 0) {
  console.error("Validação do workflow de agentes falhou:\n");
  for (const error of errors) {
    console.error(`  - ${error}`);
  }
  console.error(`\n${errors.length} problema(s) encontrado(s).`);
  process.exit(1);
}

console.log(
  `Workflow de agentes OK: CLAUDE.md (com gate de Plan Mode), ${requiredAgents.length} agentes em .claude/agents/, ${requiredRules.length} regras em docs/rules/, ${requiredDocs.length} documento(s) de workflow e ${requiredSkills.length} skills em .claude/skills/.`,
);
