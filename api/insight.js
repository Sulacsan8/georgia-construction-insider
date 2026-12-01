import { handle, json, HttpError, getUser, getMember } from "./_lib.js";
import { canRead } from "./_insight-access.js";
import { loadInsights } from "./_insights-data.js";

// Returns one full Project Insight. Member and annual-only insights need a signed-in member on the right plan.
export const GET = handle(async (request) => {
  const slug = new URL(request.url).searchParams.get("slug") || "";
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) throw new HttpError(400, "Missing insight.");
  const insight = loadInsights().get(slug);
  if (!insight) throw new HttpError(404, "Insight not found.");
  if (insight.access !== "free") {
    const user = await getUser(request);
    const member = await getMember(user.id);
    if (!canRead(insight.access, member)) {
      throw new HttpError(403, insight.access === "annual" ? "This Project Insight is for annual members." : "This Project Insight is for GCI members.");
    }
  }
  return json(200, { insight });
});
