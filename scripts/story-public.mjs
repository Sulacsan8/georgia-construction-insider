// What the public pages may carry for each news story: the card fields plus the two-paragraph teaser.
// Full bodies and the members-only Key Facts (FACT_EXTRAS) are served by /api/story after a membership check.
import { parseSite } from "../api/_stories-data.js";

export const teaserOf = (s) => (s.body || []).filter((p) => !p.startsWith("<")).slice(0, 2);

// JSON that is safe inside an inline <script>: no "</script>" or "<!--" can appear.
const inlineJson = (v) => JSON.stringify(v).replace(/</g, "\\u003c");

export function publicSiteHtml(html) {
  const { stories, facts } = parseSite(html);
  const shipped = stories.value.map((s) => ({ ...s, body: teaserOf(s), partial: true }));
  // Keep the same "[\n ... \n]" and "{\n}" shape so the output can be read back the same way as the source.
  const storiesText = "[\n" + shipped.map(inlineJson).join(",\n") + "\n]";
  const edits = [[stories.from, stories.to, storiesText], [facts.from, facts.to, "{\n}"]].sort((a, b) => b[0] - a[0]);
  let out = html;
  for (const [from, to, text] of edits) out = out.slice(0, from) + text + out.slice(to);
  return out;
}
