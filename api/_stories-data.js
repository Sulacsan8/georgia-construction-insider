// Reads the news stories (STORIES) and their members-only Key Facts (FACT_EXTRAS) out of index.html.
// Used by /api/story on the server and by the build, which ships only teasers in the public pages.
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Finds a JS literal by its declaration, e.g. "const STORIES=", and returns its value and position.
export function literalFrom(html, decl, close) {
  const start = html.indexOf(decl);
  if (start < 0) throw new Error(`${decl} not found in index.html`);
  const from = start + decl.length;
  const end = html.indexOf(close, from);
  if (end < 0) throw new Error(`End of ${decl} not found in index.html`);
  const to = end + close.length - 1;
  return { from, to, value: new Function(`return ${html.slice(from, to)}`)() };
}

export const parseSite = (html) => ({
  stories: literalFrom(html, "const STORIES=", "\n];"),
  facts: literalFrom(html, "const FACT_EXTRAS=", "\n};"),
});

let cache;

export function loadSite(file = join(process.cwd(), "index.html")) {
  if (cache) return cache;
  const { stories, facts } = parseSite(readFileSync(file, "utf8"));
  cache = { byId: new Map(stories.value.map((s) => [s.id, s])), facts: facts.value };
  return cache;
}
