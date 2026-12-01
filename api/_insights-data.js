// Loads the Project Insight files (insights/*.js) on the server, the same way scripts/build-pages.mjs does.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

let cache;

export function loadInsights(dir = join(process.cwd(), "insights")) {
  if (cache) return cache;
  const files = readdirSync(dir).filter((f) => f.endsWith(".js")).sort();
  const js = "var INSIGHTS=window.INSIGHTS=[];\n" + files.map((f) => readFileSync(join(dir, f), "utf8")).join("\n");
  const list = new Function("window", js + "\nreturn INSIGHTS;")({});
  cache = new Map(list.map((p) => [p.slug, p]));
  return cache;
}
