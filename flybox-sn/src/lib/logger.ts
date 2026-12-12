/**
 * Journalisation côté serveur. Les secrets (URL de connexion, mots de passe)
 * sont masqués avant écriture. Rien de ceci n'est envoyé au navigateur.
 */
const SECRET_PATTERNS: [RegExp, string][] = [
  [/postgres(?:ql)?:\/\/[^\s"'`]+/gi, "postgresql://***"],
  [/(password|passwd|pwd|secret|api_key|apikey|token)=([^&\s"']+)/gi, "$1=***"],
];

function scrub(value: unknown): unknown {
  if (typeof value === "string") {
    return SECRET_PATTERNS.reduce((s, [re, rep]) => s.replace(re, rep), value);
  }
  if (value instanceof Error) {
    const code = (value as { code?: unknown }).code;
    return `${value.name}${code ? ` [${String(code)}]` : ""}: ${scrub(value.message)}`;
  }
  return value;
}

export const logger = {
  info: (msg: string, ...args: unknown[]) => console.info(scrub(msg), ...args.map(scrub)),
  warn: (msg: string, ...args: unknown[]) => console.warn(scrub(msg), ...args.map(scrub)),
  error: (msg: string, ...args: unknown[]) => console.error(scrub(msg), ...args.map(scrub)),
};
