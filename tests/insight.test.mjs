import test from "node:test";
import assert from "node:assert/strict";
import { GET } from "../api/insight.js";
import { canRead } from "../api/_insight-access.js";
import { loadInsights } from "../api/_insights-data.js";

const all = [...loadInsights().values()];
const pick = (access) => all.find((p) => p.access === access);
const ask = (slug, token) => GET(new Request("https://georgiaconstructioninsider.com/api/insight?slug=" + slug, { headers: token ? { authorization: "Bearer " + token } : {} }));

// Test sessions: each token maps to a member row (null = signed in but no membership row).
const MEMBERS = {
  "none-token": { status: "none", plan: null },
  "monthly-token": { status: "active", plan: "monthly" },
  "annual-token": { status: "active", plan: "annual" },
  "annual-trial-token": { status: "trialing", plan: "annual" },
  "annual-canceled-token": { status: "canceled", plan: "annual" },
  "norow-token": null,
};

test("access rules for every member type", () => {
  const rows = { none: null, ...Object.fromEntries(Object.entries(MEMBERS).map(([k, v]) => [k.replace("-token", ""), v])) };
  const expect = {
    none: [true, false, false], monthly: [true, true, false], annual: [true, true, true],
    "annual-trial": [true, true, true], "annual-canceled": [true, false, false], norow: [true, false, false],
  };
  for (const [who, [free, member, annual]] of Object.entries(expect)) {
    assert.equal(canRead("free", rows[who]), free, who + " free");
    assert.equal(canRead("member", rows[who]), member, who + " member");
    assert.equal(canRead("annual", rows[who]), annual, who + " annual");
  }
  assert.equal(canRead("something-else", MEMBERS["annual-token"]), false);
});

test("API returns full insights only to the right members", async () => {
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
    const free = pick("free"), member = pick("member"), annual = pick("annual");
    assert(free && member && annual, "repo has free, member and annual insights");

    let res = await ask(free.slug);
    assert.equal(res.status, 200);
    assert.equal((await res.json()).insight.slug, free.slug);

    for (const p of [member, annual]) {
      res = await ask(p.slug);
      assert.equal(res.status, 401, "no sign-in: " + p.access);
      res = await ask(p.slug, "bad-token");
      assert.equal(res.status, 401, "expired session: " + p.access);
    }

    const cases = [
      ["none-token", 403, 403], ["norow-token", 403, 403], ["monthly-token", 200, 403],
      ["annual-token", 200, 200], ["annual-trial-token", 200, 200], ["annual-canceled-token", 403, 403],
    ];
    for (const [token, memberStatus, annualStatus] of cases) {
      res = await ask(member.slug, token);
      assert.equal(res.status, memberStatus, token + " on member insight");
      res = await ask(annual.slug, token);
      assert.equal(res.status, annualStatus, token + " on annual insight");
      const body = await res.json();
      if (annualStatus === 200) assert.deepEqual(body.insight.sections, annual.sections);
      else assert.equal(body.insight, undefined, "no content leaks on refusal");
    }

    res = await ask(member.slug, "annual-token");
    assert.equal(res.headers.get("cache-control"), "no-store");
    assert.equal((await ask("../etc/passwd")).status, 400);
    assert.equal((await ask("no-such-insight")).status, 404);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
