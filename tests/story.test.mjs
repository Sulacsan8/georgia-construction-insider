import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GET } from "../api/story.js";
import { parseSite } from "../api/_stories-data.js";
import { publicSiteHtml, teaserOf } from "../scripts/story-public.mjs";

const html = readFileSync("index.html", "utf8");
const { stories, facts } = parseSite(html);
const ask = (id, token) => GET(new Request("https://georgiaconstructioninsider.com/api/story?id=" + id, { headers: token ? { authorization: "Bearer " + token } : {} }));
const MEMBERS = {
  "none-token": { status: "none", plan: null },
  "monthly-token": { status: "active", plan: "monthly" },
  "annual-token": { status: "active", plan: "annual" },
  "canceled-token": { status: "canceled", plan: "annual" },
  "norow-token": null,
};

test("published pages carry story teasers only and no Key Facts", () => {
  const out = publicSiteHtml(html);
  const shipped = parseSite(out);
  assert.equal(shipped.stories.value.length, stories.value.length);
  assert.deepEqual(shipped.facts.value, {});
  const enc = (t) => JSON.stringify(t).slice(1, -1).replace(/</g, "\\u003c");
  for (const s of stories.value) {
    const v = shipped.stories.value.find((x) => x.id === s.id);
    assert.equal(v.partial, true, s.id);
    assert.deepEqual(v.body, teaserOf(s), s.id);
    assert.equal(v.title, s.title, s.id);
    const teaser = new Set(teaserOf(s));
    for (const p of s.body) if (!teaser.has(p) && p.length > 40) assert(!out.includes(enc(p)), "story text leaked: " + s.id);
  }
  assert(Object.keys(facts.value).length > 100, "source still has Key Facts");
  assert(!out.slice(out.indexOf("const STORIES=")).split("const FACT_EXTRAS=")[0].includes("</script"), "no script break inside shipped stories");
  assert(out.includes("<!--SEO-->"), "SEO block kept");
});

test("story API returns full articles only to active members", async () => {
  const originalFetch = globalThis.fetch;
  process.env.SUPABASE_URL = "https://gci-auth.invalid";
  process.env.SUPABASE_ANON_KEY = "local-anon-test-key";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "local-service-test-key";
  globalThis.fetch = async (url, options) => {
    url = String(url);
    if (url.endsWith("/auth/v1/user")) {
      const token = options.headers.Authorization.replace("Bearer ", "");
      return token in MEMBERS ? Response.json({ id: token }) : Response.json({}, { status: 401 });
    }
    if (url.includes("/rest/v1/members?id=eq.")) {
      const id = decodeURIComponent(url.split("id=eq.")[1].split("&")[0]);
      return Response.json(MEMBERS[id] ? [MEMBERS[id]] : []);
    }
    throw new Error("Unexpected fetch " + url);
  };
  try {
    const s = stories.value.find((x) => (facts.value[x.id] || []).length && x.body.length > 3);
    assert(s, "a story with Key Facts and a long body");
    assert.equal((await ask(s.id)).status, 401);
    assert.equal((await ask(s.id, "bad-token")).status, 401);
    for (const [token, status] of [["none-token", 403], ["norow-token", 403], ["canceled-token", 403], ["monthly-token", 200], ["annual-token", 200]]) {
      const res = await ask(s.id, token);
      assert.equal(res.status, status, token);
      const body = await res.json();
      if (status === 200) {
        assert.deepEqual(body.body, s.body);
        assert.deepEqual(body.facts, facts.value[s.id]);
        assert.equal(res.headers.get("cache-control"), "no-store");
      } else assert.equal(body.body, undefined, "no content on refusal: " + token);
    }
    assert.equal((await ask("../index", "annual-token")).status, 400);
    assert.equal((await ask("story-no-such-story", "annual-token")).status, 404);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
