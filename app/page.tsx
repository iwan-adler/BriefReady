import { Workspace } from "@/components/application-shell";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const llmConfigured = Boolean(
    process.env.ANTHROPIC_API_KEY && process.env.BRIEF_MODEL,
  );
  return <Workspace llmConfigured={llmConfigured} />;
}
