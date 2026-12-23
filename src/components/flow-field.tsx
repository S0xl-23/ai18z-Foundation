import { useEffect, useRef } from "react";

/** One arrangement of the lines; the field eases from one to the next as sections scroll by. */
type Shape = {
  focusX: number;
  focusY: number;
  pinch: number;
  spread: number;
  twist: number;
  density: number;
  nodes: number;
  branch: number;
  order: number;
  chroma: number;
  drift: number;
  respond: number;
};
type Node = { at: number; rank: number };
type Strand = {
  /** Position across the bundle, from -1 to 1. */
  lane: number;
  phase: number;
  alpha: number;
  rank: number;
  /** How far along the sweep this strand runs before it stops. */
  reach: number;
  track: number;
  depth: number;
  nodes: Node[];
};
type Bundle = {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  ox: number;
  oy: number;
  phase: number;
  bow: number;
  strands: Strand[];
};
type Rgb = [number, number, number];

const SHAPES = {
  hero: {
    focusX: 0.66,
    focusY: 0.47,
    pinch: 0.86,
    spread: 0.26,
    twist: 1.3,
    density: 1,
    nodes: 0.5,
    branch: 0.22,
    order: 0,
    chroma: 1,
    drift: 1,
    respond: 1,
  },
  identity: {
    focusX: 0.8,
    focusY: 0.2,
    pinch: 1,
    spread: 0.1,
    twist: 0.35,
    density: 0.42,
    nodes: 0.12,
    branch: 0,
    order: 0,
    chroma: 0.75,
    drift: 0.5,
    respond: 1,
  },
  faculties: {
    focusX: 0.45,
    focusY: 0.1,
    pinch: 0.9,
    spread: 0.22,
    twist: 0.15,
    density: 0.7,
    nodes: 0.3,
    branch: 1,
    order: 0.18,
    chroma: 0.45,
    drift: 0.6,
    respond: 1,
  },
  memory: {
    focusX: 0.42,
    focusY: 0.5,
    pinch: 0.6,
    spread: 0.26,
    twist: 0.7,
    density: 0.5,
    nodes: 1,
    branch: 0.1,
    order: 0.1,
    chroma: 0.55,
    drift: 0.55,
    respond: 1,
  },
  tools: {
    focusX: 0.36,
    focusY: 0.5,
    pinch: 0.96,
    spread: 0.16,
    twist: 0.25,
    density: 0.75,
    nodes: 0.35,
    branch: 1,
    order: 0,
    chroma: 0.6,
    drift: 0.7,
    respond: 1,
  },
  exit: {
    focusX: 0.5,
    focusY: 0.6,
    pinch: 1,
    spread: 0.07,
    twist: 0.3,
    density: 0.3,
    nodes: 0.1,
    branch: 0,
    order: 0,
    chroma: 0.55,
    drift: 0.35,
    respond: 1,
  },
} satisfies Record<string, Shape>;
export type FlowShape = keyof typeof SHAPES;
const SHAPE_KEYS = Object.keys(SHAPES.hero) as (keyof Shape)[];

/** Each sweep enters at one edge and leaves at another: [fromX, fromY, toX, toY]. */
const SWEEPS: ReadonlyArray<[number, number, number, number]> = [
  [-0.12, 0.18, 1.12, 0.92],
  [-0.12, 0.88, 1.12, 0.08],
  [0.3, -0.14, 0.98, 1.14],
  [-0.12, 0.52, 1.12, 0.4],
  [1, -0.14, 0.42, 1.14],
];
const SLOTS = 14;
const SEED = 17;
/** Bundles, strands per bundle, steps per strand and pixel-ratio cap, by screen size. */
const DETAIL = {
  full: [5, 30, 56, 1.5],
  balanced: [5, 20, 44, 1.25],
  minimal: [3, 12, 32, 1],
} as const;
const LAYER_ALPHA = [0.34, 0.54, 0.74] as const;

/** A small repeatable random source, so the drawing is the same on every visit. */
function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let n = state;
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

function makeBundles(count: number, perBundle: number): Bundle[] {
  const random = seeded(SEED);
  return SWEEPS.slice(0, count).map(([ax, ay, bx, by], index) => {
    const nudge = () => (random() - 0.5) * 0.12;
    const bundle: Bundle = {
      ax: ax + nudge(),
      ay: ay + nudge(),
      bx: bx + nudge(),
      by: by + nudge(),
      ox: (random() - 0.5) * 0.5,
      oy: (random() - 0.5) * 0.5,
      phase: random() * Math.PI * 2,
      bow: 0.05 + 0.09 * random(),
      strands: [],
    };
    const own = seeded(7919 * SEED + 104729 * index + 1);
    for (let i = 0; i < perBundle; i += 1) {
      const lane = perBundle === 1 ? 0 : (i / (perBundle - 1)) * 2 - 1;
      const full = own() < 0.62;
      const nodes: Node[] = [];
      const nodeCount = 1 + Math.floor(3 * own());
      for (let n = 0; n < nodeCount; n += 1) nodes.push({ at: 0.08 + 0.84 * own(), rank: own() });
      const jitter = (own() - 0.5) * (1.2 / perBundle);
      const phase = own() * Math.PI * 2;
      const alpha = 0.22 + 0.6 * own();
      const rank = own();
      const reach = full ? 1 : 0.42 + 0.4 * own();
      const slot = Math.floor(SLOTS * own());
      const depth = own();
      bundle.strands.push({
        lane: lane + jitter,
        phase,
        alpha,
        rank,
        reach,
        track: (slot + 0.5) / SLOTS,
        depth,
        nodes,
      });
    }
    return bundle;
  });
}

/** Strands are stroked in six passes: far then near, each faint to strong. */
const layerOf = (strand: Strand) =>
  (strand.depth < 0.5 ? 0 : 3) + (strand.alpha < 0.42 ? 0 : strand.alpha < 0.62 ? 1 : 2);
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const rgba = (c: Rgb, a: number) => `rgba(${c[0] | 0}, ${c[1] | 0}, ${c[2] | 0}, ${a})`;

/**
 * Fine lines sweep in from the edges and gather into one glowing knot. They lean with
 * scrolling, part around the pointer and regroup for each section marked `data-flow`.
 * Reduced motion draws a still frame.
 */
export function FlowField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const root = document.documentElement;
    const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    let width = 1;
    let height = 1;
    let ratio = 1;
    let steps = 56;
    let raf = 0;
    let last = 0;
    let time = 0;
    let bundles: Bundle[] = [];
    let layers: { bundle: Bundle; strand: Strand }[][] = [];
    let colors: { ink: Rgb; signal: Rgb; ember: Rgb; dark: boolean } | null = null;
    const point = { x: 0, y: 0 };

    const target: Shape = { ...SHAPES.hero };
    // The lines open out from a tight, colorless bundle when the page first appears.
    const shape: Shape = reduce
      ? { ...target }
      : { ...target, spread: target.spread * 0.3, chroma: 0, nodes: 0 };

    const pointer = { x: 0.5, y: 0.5, toX: 0.5, toY: 0.5, energy: 0, lastX: 0, lastY: 0 };
    const scroll = { y: window.scrollY, velocity: 0, flow: 0, flowSpeed: 0 };

    const readColor = (name: string): Rgb | null => {
      const value = getComputedStyle(root).getPropertyValue(name).trim();
      if (!value || !probe) return null;
      probe.clearRect(0, 0, 1, 1);
      probe.fillStyle = value;
      probe.fillRect(0, 0, 1, 1);
      const px = probe.getImageData(0, 0, 1, 1).data;
      return [px[0] ?? 128, px[1] ?? 128, px[2] ?? 128];
    };
    const readColors = () => {
      const ink = readColor("--flow-ink");
      const signal = readColor("--cobalt");
      const ember = readColor("--ember");
      colors =
        ink && signal && ember
          ? { ink, signal, ember, dark: ink[0] + ink[1] + ink[2] > 382 }
          : null;
    };

    const resize = () => {
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      const tier = width < 720 ? "minimal" : width < 1100 ? "balanced" : "full";
      const [count, perBundle, stepCount, cap] = DETAIL[tier];
      steps = stepCount;
      ratio = Math.min(window.devicePixelRatio || 1, cap);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      bundles = makeBundles(count, perBundle);
      layers = [[], [], [], [], [], []];
      for (const bundle of bundles)
        for (const strand of bundle.strands) layers[layerOf(strand)]?.push({ bundle, strand });
    };

    // Each strand follows its bundle's sweep through the knot, fanning out towards the edges.
    const place = (b: Bundle, s: Strand, t: number) => {
      const p = shape;
      const fx = p.focusX + b.ox * (1 - p.pinch);
      const fy = p.focusY + b.oy * (1 - p.pinch);
      const cx = 2 * fx - (b.ax + b.bx) / 2;
      const cy = 2 * fy - (b.ay + b.by) / 2;
      const r = 1 - t;
      let x = r * r * b.ax + 2 * r * t * cx + t * t * b.bx;
      let y = r * r * b.ay + 2 * r * t * cy + t * t * b.by;
      const dx = 2 * r * (cx - b.ax) + 2 * t * (b.bx - cx);
      const dy = 2 * r * (cy - b.ay) + 2 * t * (b.by - cy);
      const length = Math.hypot(dx, dy) || 1;
      const away = Math.abs(2 * t - 1);
      const open = 1 - p.pinch + p.pinch * (0.05 + away ** 1.15);
      const turn = Math.cos(
        p.twist * Math.PI * 2 * (t - 0.5) + b.phase + 0.55 * s.lane + 0.11 * time * p.drift,
      );
      const branch = t > 0.5 ? p.branch * ((t - 0.5) * 2) ** 1.6 * 0.34 : 0;
      const ripple = 0.012 * Math.sin(6.5 * t + s.phase + 0.19 * time * p.drift) * open;
      const sway =
        Math.sin(t * Math.PI * 1.6 + b.phase + 0.07 * time * p.drift) *
        b.bow *
        (0.25 + 0.75 * away) *
        (1 - p.order);
      const offset = s.lane * (p.spread * open * turn + branch) + ripple + sway;
      x += (-dy / length) * offset;
      y += (dx / length) * offset;
      if (p.order > 0) {
        x += (-0.06 + 1.12 * t - x) * p.order;
        y += (s.track - y) * p.order;
      }
      const loose = 1 - 0.9 * p.order;
      if (scroll.flow)
        y -= scroll.flow * p.respond * loose * (0.035 + 0.11 * s.depth) * (0.35 + away);
      if (pointer.energy > 0.01) {
        const aspect = width / height;
        const px = (x - pointer.x) * aspect;
        const py = y - pointer.y;
        const near = px * px + py * py;
        if (near < 0.09) {
          const push =
            (pointer.energy * p.respond * loose * 0.016 * (0.4 + s.depth)) / (60 * near + 0.25);
          const distance = Math.sqrt(near) || 1;
          x += ((px / distance) * push) / aspect;
          y += (py / distance) * push;
        }
      }
      point.x = x * canvas.width;
      point.y = y * canvas.height;
    };

    const trace = (bundle: Bundle, strand: Strand) => {
      const end = Math.max(2, Math.round(steps * strand.reach));
      for (let i = 0; i <= end; i += 1) {
        place(bundle, strand, i / steps);
        if (i === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      }
    };

    const paint = () => {
      if (!colors) return;
      const w = canvas.width;
      const h = canvas.height;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const gx = shape.focusX * w;
      const gy = shape.focusY * h;
      const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, 0.46 * Math.max(w, h));
      const rest = rgba(colors.ink, colors.dark ? 0.62 : 0.5);
      glow.addColorStop(0, rgba(mix(colors.ink, colors.ember, 0.35 + 0.65 * shape.chroma), 1));
      glow.addColorStop(0.14, rgba(mix(colors.ink, colors.signal, 0.3 + 0.6 * shape.chroma), 0.95));
      glow.addColorStop(Math.min(0.9, 0.2 + 0.26 * shape.chroma), rest);
      glow.addColorStop(1, rest);
      ctx.strokeStyle = glow;
      ctx.globalCompositeOperation = colors.dark ? "lighter" : "source-over";
      const strength = colors.dark ? 0.56 : 0.5;

      layers.forEach((layer, index) => {
        const near = index >= 3;
        ctx.lineWidth = (near ? 1 : 0.72) * ratio;
        const alpha = (LAYER_ALPHA[index % 3] ?? 0.5) * strength * (near ? 1 : 0.8);
        let any = false;
        ctx.beginPath();
        for (const { bundle, strand } of layer) {
          if ((shape.density - strand.rank) * 8 + 1 >= 1) {
            trace(bundle, strand);
            any = true;
          }
        }
        if (any) {
          ctx.globalAlpha = alpha;
          ctx.stroke();
        }
        // Strands at the edge of the current density fade rather than pop.
        for (const { bundle, strand } of layer) {
          const fade = (shape.density - strand.rank) * 8 + 1;
          if (fade <= 0 || fade >= 1) continue;
          ctx.globalAlpha = alpha * fade;
          ctx.beginPath();
          trace(bundle, strand);
          ctx.stroke();
        }
      });

      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = rgba(colors.ink, 1);
      for (const bundle of bundles) {
        for (const strand of bundle.strands) {
          if (strand.rank > shape.density) continue;
          for (const node of strand.nodes) {
            const show = Math.min(1, Math.max(0, (shape.nodes - node.rank) * 6));
            if (show <= 0 || node.at > strand.reach) continue;
            place(bundle, strand, node.at);
            const size = (node.rank < 0.22 * shape.nodes ? 3.2 : 1.5) * ratio;
            ctx.globalAlpha = 0.75 * show;
            ctx.fillRect(point.x - size / 2, point.y - size / 2, size, size);
          }
        }
      }
      ctx.globalAlpha = 1;
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      // Colors arrive with the stylesheet, which can land after the first frame.
      if (!colors) readColors();
      const dt = last ? Math.min(0.05, Math.max(0.001, (now - last) / 1000)) : 0.016;
      last = now;
      time += dt;

      const y = window.scrollY;
      const speed = (y - scroll.y) / dt;
      scroll.y = y;
      scroll.velocity += (speed - scroll.velocity) * ease(10, dt);
      const lean = Math.min(1, Math.max(-1, scroll.velocity / Math.max(1, 3 * height)));
      const parts = Math.max(1, Math.ceil(dt / 0.008));
      const part = dt / parts;
      for (let i = 0; i < parts; i += 1) {
        scroll.flowSpeed += (90 * (lean - scroll.flow) - 14 * scroll.flowSpeed) * part;
        scroll.flow += scroll.flowSpeed * part;
      }

      const follow = ease(7, dt);
      pointer.x += (pointer.toX - pointer.x) * follow;
      pointer.y += (pointer.toY - pointer.y) * follow;
      pointer.energy *= Math.exp(-2.2 * dt);

      const settleRate = ease(2.6, dt);
      for (const key of SHAPE_KEYS) shape[key] += (target[key] - shape[key]) * settleRate;
      paint();
    };

    const still = () => {
      readColors();
      Object.assign(shape, target);
      paint();
    };
    const onResize = () => {
      resize();
      if (reduce) still();
    };
    const onTheme = () => {
      readColors();
      if (reduce) still();
    };
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointer.toX = event.clientX / width;
      pointer.toY = event.clientY / height;
      const moved = Math.hypot(event.clientX - pointer.lastX, event.clientY - pointer.lastY);
      pointer.lastX = event.clientX;
      pointer.lastY = event.clientY;
      pointer.energy = Math.min(1, pointer.energy + moved / 240);
    };
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      last = 0;
      if (!document.hidden && !reduce) raf = requestAnimationFrame(frame);
    };

    // The section crossing the middle of the screen decides how the lines are arranged.
    const inView = new Set<Element>();
    const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-flow]"));
    const sectionWatch = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) inView.add(entry.target);
          else inView.delete(entry.target);
        }
        const current = sections.filter((section) => inView.has(section)).pop();
        const name = current?.dataset["flow"];
        if (!name || !(name in SHAPES)) return;
        Object.assign(target, SHAPES[name as FlowShape]);
        if (reduce) still();
      },
      { rootMargin: "-48% 0px -48% 0px" },
    );
    for (const section of sections) sectionWatch.observe(section);

    resize();
    readColors();
    if (reduce) raf = requestAnimationFrame(still);
    else raf = requestAnimationFrame(frame);
    const themeWatch = new MutationObserver(onTheme);
    themeWatch.observe(root, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("resize", onResize, { passive: true });
    if (!reduce) {
      window.addEventListener("pointermove", onPointer, { passive: true });
      document.addEventListener("visibilitychange", onVisibility);
    }
    return () => {
      cancelAnimationFrame(raf);
      themeWatch.disconnect();
      sectionWatch.disconnect();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <div aria-hidden="true" className="bg-flow fixed inset-0 z-0">
      <canvas ref={ref} className="block size-full" />
    </div>
  );
}
