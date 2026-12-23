import { useEffect, useRef, useState, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type RevealProps = HTMLAttributes<HTMLElement> & {
  as?: "div" | "section";
  /** Position in a group, so neighbours ease in one after another. */
  order?: number;
};

/**
 * Eases its content in the first time it scrolls into view. Content already on screen when
 * the page loads, and everything under reduced motion, simply stays visible.
 */
export function Reveal({ as: Tag = "div", order = 0, className, style, ...props }: RevealProps) {
  const ref = useRef<HTMLElement>(null);
  const [stage, setStage] = useState<"shown" | "waiting" | "in">("shown");

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.88) return;
    setStage("waiting");
    const watcher = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        setStage("in");
        watcher.disconnect();
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.08 },
    );
    watcher.observe(el);
    return () => watcher.disconnect();
  }, []);

  return (
    <Tag
      ref={ref as never}
      className={cn(stage !== "shown" && "reveal", stage === "in" && "is-in", className)}
      style={{ ...style, ["--i" as string]: order }}
      {...props}
    />
  );
}
