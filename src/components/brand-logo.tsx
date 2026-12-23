import { AgentMark } from "@/components/chat/agent-mark";

export function BrandLogo() {
  return (
    <span className="inline-flex items-center gap-2.5 align-middle">
      <AgentMark className="size-8" />
      <span>ai18z</span>
    </span>
  );
}