// What the public /insights.js may carry for each Project Insight.
// Free insights go out in full. Member and annual-only insights keep only the card and teaser fields;
// the full text is served by /api/insight after a membership check.
const TEASER_FIELDS = ["slug", "order", "access", "teaserParas", "sector", "region", "title", "company", "place",
  "statline", "status", "stage", "value", "area", "updated", "img", "alt", "credit", "related", "dek"];

export function publicView(p) {
  if (p.access === "free") return p;
  const out = {};
  for (const k of TEASER_FIELDS) if (p[k] !== undefined) out[k] = p[k];
  const first = (p.sections || [])[0] || { h: "", body: [] };
  out.partial = true;
  out.facts = [];
  out.glance = [];
  out.timelineIntro = "";
  out.timeline = [];
  out.sections = [{ h: first.h, body: (first.body || []).slice(0, p.teaserParas || 2) }];
  return out;
}

export const publicInsightsJs = (list) => "var INSIGHTS=window.INSIGHTS=" + JSON.stringify(list.map(publicView)) + ";\n";
