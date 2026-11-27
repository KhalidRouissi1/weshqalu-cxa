import { getAIConfig } from "../../services/cxa/ai-provider";
import { cookies } from "next/headers";
import { Session } from "../../domain/types";
import { readSessionCookie } from "./auth";

export type AppBootstrap = {
  session: Session | null;
  demoEnabled: boolean;
  voiceEnabled: boolean;
  agentMode: "ai" | "guided";
};

// Only public feature flags and the verified session reach the browser.
export async function getAppBootstrap(): Promise<AppBootstrap> {
  const jar = await cookies();
  return {
    session: readSessionCookie(jar.get("cxa_session")?.value),
    demoEnabled: process.env.CXA_DEMO_MODE !== "false",
    agentMode: getAIConfig() ? "ai" : "guided",
    voiceEnabled: !!(
      (process.env.CXA_HAMSA_API_KEY || process.env.HAMSA_SECRET_KEY || process.env.HAMSA_API_KEY) &&
      (process.env.CXA_HAMSA_AGENT_ID || process.env.HAMSA_AGENT_ID) &&
      process.env.CXA_SESSION_SECRET
    ),
  };
}
