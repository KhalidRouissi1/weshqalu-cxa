import { Member, Session, State } from "../../domain/types";
export async function membershipStatus(session: Session, state: State) {
  const member = state.members.find((m) => m.id === session.memberId);
  if (!member) throw new Error("Member is unavailable");
  if (session.demo)
    return {
      status: member.membershipStatus,
      updatedAt: member.updatedAt,
      source: "mock",
      demo: true,
      note: "هذه حالة من المحاكي التجريبي، ولا تمثل سجلًا لدى الجمعية.",
    };
  const url = process.env.CXA_MEMBERSHIP_API_URL;
  const token = process.env.CXA_MEMBERSHIP_API_TOKEN;
  if (!url || !token)
    return {
      status: null,
      source: "unavailable",
      demo: false,
      note: "لم يتم ربط نظام العضوية بعد. تواصل مع فريق العضوية للتحقق من الحالة.",
    };
  if (!url.startsWith("https://"))
    throw new Error("Membership API must use HTTPS");
  const response = await fetch(
    `${url.replace(/\/$/, "")}/members/${encodeURIComponent(member.id)}/status`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    },
  );
  if (!response.ok) throw new Error("Membership provider unavailable");
  const data = await response.json();
  if (
    data.memberId !== member.id ||
    !["pending", "active", "expired"].includes(data.status) ||
    !Number.isFinite(Date.parse(data.updatedAt))
  )
    throw new Error("Invalid membership response");
  return {
    status: data.status as Member["membershipStatus"],
    updatedAt: data.updatedAt,
    source: "replit",
    demo: false,
    note: "الحالة مقروءة من نظام العضوية المتصل.",
  };
}
