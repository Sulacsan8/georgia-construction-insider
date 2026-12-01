import { handle, json, HttpError, getUser, getMember } from "./_lib.js";
import { isMember } from "./_insight-access.js";
import { loadSite } from "./_stories-data.js";

// Returns a news story's full body and Key Facts. Every story is members-only beyond its teaser.
export const GET = handle(async (request) => {
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!/^story-[a-z0-9-]{1,120}$/.test(id)) throw new HttpError(400, "Missing story.");
  const { byId, facts } = loadSite();
  const story = byId.get(id);
  if (!story) throw new HttpError(404, "Story not found.");
  const user = await getUser(request);
  const member = await getMember(user.id);
  if (!isMember(member)) throw new HttpError(403, "This article is for GCI members.");
  return json(200, { id, body: story.body, facts: facts[id] || [] });
});
