// Who may read which Project Insight. Mirrors isMember and isAnnual in index.html.
export const ACTIVE_STATUSES = ["active", "trialing", "past_due", "canceling"];

export const isMember = (member) => !!member && ACTIVE_STATUSES.includes(member.status);

export function canRead(access, member) {
  if (access === "free") return true;
  if (access === "member") return isMember(member);
  if (access === "annual") return isMember(member) && member.plan === "annual";
  return false;
}
