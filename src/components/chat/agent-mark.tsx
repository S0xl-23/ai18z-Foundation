import { cn } from "@/lib/utils";
import logo from "@/assets/ai18z-star-logo.png.asset.json";

/** The ai18z badge, used wherever the assistant introduces itself. */
export function AgentMark({ className }: { className?: string }) {
  return (
    <img
      src={logo.url}
      alt=""
      width={40}
      height={40}
      className={cn("size-10 shrink-0 rounded-[22%]", className)}
    />
  );
}
