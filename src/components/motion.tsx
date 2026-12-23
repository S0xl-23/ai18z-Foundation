import { useEffect } from "react";

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Buttons marked `data-magnetic` lean gently towards a nearby mouse and bounce back, and
 * the spot of each press is kept as the centre of the next page-change warp.
 * Does nothing under reduced motion.
 */
export function Motion() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    let x = 0;
    let y = 0;
    const pulled = new Set<HTMLElement>();
    const pull = () => {
      frame = 0;
      for (const el of document.querySelectorAll<HTMLElement>("[data-magnetic]")) {
        const box = el.getBoundingClientRect();
        const dx = x - (box.left + box.width / 2);
        const dy = y - (box.top + box.height / 2);
        if (Math.abs(dx) < box.width / 2 + 48 && Math.abs(dy) < box.height / 2 + 48) {
          el.style.setProperty("--mx", `${clamp(0.04 * dx, -3, 3).toFixed(2)}px`);
          el.style.setProperty("--my", `${clamp(0.06 * dy, -2, 2).toFixed(2)}px`);
          pulled.add(el);
        } else if (pulled.delete(el)) {
          el.style.removeProperty("--mx");
          el.style.removeProperty("--my");
        }
      }
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      x = event.clientX;
      y = event.clientY;
      if (!frame) frame = requestAnimationFrame(pull);
    };
    // Remembers where the last press landed, so the next page change warps out from that spot.
    const onPress = (event: PointerEvent) => {
      const root = document.documentElement;
      root.style.setProperty("--vt-x", `${event.clientX}px`);
      root.style.setProperty("--vt-y", `${event.clientY}px`);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onPress, { passive: true });

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onPress);
      for (const el of pulled) {
        el.style.removeProperty("--mx");
        el.style.removeProperty("--my");
      }
    };
  }, []);
  return null;
}
