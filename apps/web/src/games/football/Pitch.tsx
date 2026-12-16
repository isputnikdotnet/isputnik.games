import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { Football } from "@isputnik/games-engine";
import { frameAt, frameOfStep, shapeAt, type Keyframe, type Point, type Replay } from "./replay";

// The 2D view (docs/football-plan.md › The 2D view): a top-down pitch in
// Canvas 2D, drawing the replay's keyframes eased into each other at the
// chosen speed, pausing on the moments that matter with their line.

export type Speed = 1 | 2 | 4;

/** Match seconds per real millisecond: ×1 is about three minutes a half. */
const RATE: Record<Speed, number> = { 1: 2700 / 180_000, 2: 2700 / 90_000, 4: 2700 / 45_000 };

export interface Hold {
  ms: number;
  caption: ReactNode;
}

// Metres.
const LENGTH = 105;
const WIDTH = 68;
const MARGIN = 5;

export function LivePitch({ replay, from, speed, playing, holds, home, away, onStep, onEnd }: {
  replay: Replay;
  /** The log step to start from. */
  from: number;
  speed: Speed;
  playing: boolean;
  /** Log steps to pause on, and the line to show. */
  holds: Map<number, Hold>;
  home: Football.Crest;
  away: Football.Crest;
  onStep: (step: number) => void;
  onEnd: () => void;
}) {
  const { t } = useTranslation();
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [caption, setCaption] = useState<ReactNode>(null);
  // The loop reads these without restarting.
  const live = useRef({ speed, playing, holds, onStep, onEnd });
  useEffect(() => {
    live.current = { speed, playing, holds, onStep, onEnd };
  });

  useEffect(() => {
    const element = canvas.current;
    const box = wrap.current;
    if (!element || !box) return;
    const context = element.getContext("2d");
    if (!context) return;
    const { frames } = replay;
    if (!frames.length) {
      live.current.onEnd();
      return;
    }
    const colours = teamColours(home, away);
    const shapes = new WeakMap<Keyframe, Map<number, Point>>();
    const shape = (frame: Keyframe) => {
      let found = shapes.get(frame);
      if (!found) {
        found = shapeAt(replay, frame);
        shapes.set(frame, found);
      }
      return found;
    };

    let size = { width: 0, height: 0, scale: 1 };
    const fit = () => {
      const ratio = window.devicePixelRatio || 1;
      const width = box.clientWidth;
      const height = (width * (WIDTH + 2 * MARGIN)) / (LENGTH + 2 * MARGIN);
      element.style.height = `${height}px`;
      element.width = Math.round(width * ratio);
      element.height = Math.round(height * ratio);
      size = { width: element.width, height: element.height, scale: element.width / (LENGTH + 2 * MARGIN) };
    };
    fit();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    observer?.observe(box);

    let index = frameOfStep(frames, from);
    let playhead = frames[index].t;
    let held = -1;
    let holdUntil = 0;
    let captionUntil = 0;
    let reported = -1;
    let previous = performance.now();
    let request = 0;
    let ended = false;

    const tick = (now: number) => {
      const elapsed = Math.min(now - previous, 100);
      previous = now;
      const { speed: chosen, playing: running, holds: pauses } = live.current;
      if (running && now >= holdUntil && !ended) {
        playhead += elapsed * RATE[chosen];
        let next = frameAt(frames, playhead);
        // A moment that matters stops the clock on its frame.
        for (let i = index + 1; i <= next; i++) {
          const step = frames[i].step;
          const hold = pauses.get(step);
          if (hold && held !== step) {
            held = step;
            holdUntil = now + hold.ms;
            captionUntil = now + hold.ms + 1500;
            setCaption(hold.caption);
            playhead = frames[i].t;
            next = i;
            break;
          }
        }
        index = Math.max(index, next);
        if (index === frames.length - 1 && playhead >= frames[index].t && now >= holdUntil) ended = true;
      }
      if (frames[index].step !== reported) {
        reported = frames[index].step;
        live.current.onStep(reported);
      }
      if (captionUntil && now > captionUntil) {
        captionUntil = 0;
        setCaption(null);
      }
      draw(context, size, replay, frames, index, playhead, shape, colours);
      if (ended && now >= holdUntil) {
        live.current.onEnd();
        return;
      }
      request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(request);
      observer?.disconnect();
    };
  }, [replay, from, home, away]);

  return (
    <div className="fb-live-pitch" ref={wrap}>
      <canvas ref={canvas} role="img" aria-label={t("football.match.pitch")} />
      {caption && <div className="fb-live-caption" aria-hidden="true">{caption}</div>}
    </div>
  );
}

interface Colours {
  fill: [string, string];
  rim: [string, string];
  ink: [string, string];
  keeper: [string, string];
  surround: string;
  band: string;
}

const ease = (u: number) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);
const mixPoint = (a: Point, b: Point, u: number): Point => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });

function draw(
  c: CanvasRenderingContext2D,
  size: { width: number; height: number; scale: number },
  replay: Replay,
  frames: Keyframe[],
  index: number,
  playhead: number,
  shape: (frame: Keyframe) => Map<number, Point>,
  colours: Colours
) {
  const { width, height, scale } = size;
  if (!width) return;
  const a = frames[index];
  const b = frames[Math.min(index + 1, frames.length - 1)];
  const span = b.t - a.t;
  const u = b === a || span <= 0 ? 1 : Math.min(1, Math.max(0, (playhead - a.t) / span));
  const e = ease(u);
  const px = (x: number) => (MARGIN + x * LENGTH) * scale;
  const py = (y: number) => (MARGIN + y * WIDTH) * scale;
  const m = (metres: number) => metres * scale;

  // The ground: the home club's colours around the pitch.
  c.fillStyle = colours.surround;
  c.fillRect(0, 0, width, height);
  c.fillStyle = colours.band;
  c.fillRect(0, 0, width, m(1.2));
  c.fillRect(0, height - m(1.2), width, m(1.2));
  // Grass, mown in stripes.
  for (let i = 0; i < 12; i++) {
    c.fillStyle = i % 2 ? "#286440" : "#30764a";
    c.fillRect(px(i / 12) - (i === 0 ? m(2) : 0), py(0) - m(2), m(LENGTH / 12) + (i === 0 || i === 11 ? m(2) : 0), m(WIDTH + 4));
  }
  const lighting = c.createRadialGradient(width * .5, height * .4, 0, width * .5, height * .5, width * .65);
  lighting.addColorStop(0, "rgba(199,242,170,.12)");
  lighting.addColorStop(1, "rgba(0,12,22,.4)");
  c.fillStyle = lighting;
  c.fillRect(px(0) - m(2), py(0) - m(2), m(LENGTH + 4), m(WIDTH + 4));
  drawLines(c, px, py, m);

  // Players: the shape at each keyframe, eased between them.
  const from = shape(a);
  const to = shape(b);
  const radius = Math.max(m(2.1), 8 * (window.devicePixelRatio || 1));
  c.font = `700 ${Math.round(radius * 1.05)}px system-ui, sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  for (const side of [0, 1] as const) {
    b.slots[side].forEach((id, slot) => {
      if (!id) return;
      const target = to.get(id);
      if (!target) return;
      const start = from.get(id) ?? target;
      const at = mixPoint(start, target, e);
      const keeper = slot === 0;
      c.save();
      c.shadowColor = "rgba(0,0,0,.55)";
      c.shadowBlur = radius * .7;
      c.shadowOffsetY = radius * .4;
      c.beginPath();
      c.arc(px(at.x), py(at.y), radius, 0, Math.PI * 2);
      c.fillStyle = keeper ? colours.keeper[side] : colours.fill[side];
      c.fill();
      c.restore();
      c.lineWidth = Math.max(1, radius * 0.18);
      c.strokeStyle = colours.rim[side];
      c.stroke();
      c.fillStyle = keeper ? inkFor(colours.keeper[side]) : colours.ink[side];
      c.fillText(String(replay.numbers[id] ?? ""), px(at.x), py(at.y) + radius * 0.05);
    });
  }

  // The ball, lifted along its arc on a long ball or a shot.
  const ball = mixPoint(a.ball, b.ball, e);
  const lift = b.lift * Math.sin(Math.PI * u);
  const ballRadius = Math.max(m(0.6), 3.5 * (window.devicePixelRatio || 1)) * (1 + lift * 0.5);
  c.beginPath();
  c.ellipse(px(ball.x) + m(lift * 0.8), py(ball.y) + m(lift * 0.6), ballRadius, ballRadius * 0.6, 0, 0, Math.PI * 2);
  c.fillStyle = "rgba(0,0,0,0.28)";
  c.fill();
  c.beginPath();
  c.arc(px(ball.x), py(ball.y) - m(lift * 2.5), ballRadius, 0, Math.PI * 2);
  c.fillStyle = "#fff";
  c.fill();
  c.lineWidth = Math.max(1, ballRadius * 0.3);
  c.strokeStyle = "#1a1a1a";
  c.stroke();
}

function drawLines(c: CanvasRenderingContext2D, px: (x: number) => number, py: (y: number) => number, m: (metres: number) => number) {
  const X = (metres: number) => px(metres / LENGTH);
  const Y = (metres: number) => py(metres / WIDTH);
  c.strokeStyle = "rgba(255,255,255,0.85)";
  c.fillStyle = "rgba(255,255,255,0.85)";
  c.lineWidth = Math.max(1, m(0.15));
  c.strokeRect(X(0), Y(0), m(LENGTH), m(WIDTH));
  c.beginPath();
  c.moveTo(X(LENGTH / 2), Y(0));
  c.lineTo(X(LENGTH / 2), Y(WIDTH));
  c.stroke();
  c.beginPath();
  c.arc(X(LENGTH / 2), Y(WIDTH / 2), m(9.15), 0, Math.PI * 2);
  c.stroke();
  const spot = (x: number, y: number) => {
    c.beginPath();
    c.arc(X(x), Y(y), Math.max(1.5, m(0.3)), 0, Math.PI * 2);
    c.fill();
  };
  spot(LENGTH / 2, WIDTH / 2);
  for (const end of [0, 1] as const) {
    const dir = end === 0 ? 1 : -1;
    const line = end === 0 ? 0 : LENGTH;
    // Penalty area, goal area, the spot and the arc.
    c.strokeRect(X(Math.min(line, line + dir * 16.5)), Y(WIDTH / 2 - 20.16), m(16.5), m(40.32));
    c.strokeRect(X(Math.min(line, line + dir * 5.5)), Y(WIDTH / 2 - 9.16), m(5.5), m(18.32));
    spot(line + dir * 11, WIDTH / 2);
    const reach = Math.acos(5.5 / 9.15);
    c.beginPath();
    if (end === 0) c.arc(X(11), Y(WIDTH / 2), m(9.15), -reach, reach);
    else c.arc(X(LENGTH - 11), Y(WIDTH / 2), m(9.15), Math.PI - reach, Math.PI + reach);
    c.stroke();
    // The goal, behind the line.
    c.save();
    c.fillStyle = "rgba(255,255,255,0.25)";
    c.fillRect(X(end === 0 ? -2 : LENGTH), Y(WIDTH / 2 - 3.66), m(2), m(7.32));
    c.restore();
    c.strokeRect(X(end === 0 ? -2 : LENGTH), Y(WIDTH / 2 - 3.66), m(2), m(7.32));
  }
  // Corner arcs.
  for (const [x, y, start] of [[0, 0, 0], [LENGTH, 0, Math.PI / 2], [LENGTH, WIDTH, Math.PI], [0, WIDTH, -Math.PI / 2]] as const) {
    c.beginPath();
    c.arc(X(x), Y(y), m(1), start, start + Math.PI / 2);
    c.stroke();
  }
}

// ── Colours ─────────────────────────────────────────────────────────────

function rgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((ch) => ch + ch).join("") : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function distance(a: string, b: string): number {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

function luminance(hex: string): number {
  const [r, g, b] = rgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

const inkFor = (fill: string) => (luminance(fill) > 0.6 ? "#111" : "#fff");

function mix(a: string, b: string, u: number): string {
  const x = rgb(a);
  const y = rgb(b);
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * u)).join(",")})`;
}

const GRASS = "#43903e";
const KEEPERS = ["#f2e14c", "#ff7a1a", "#25b7c9", "#d64fd0", "#222222"];

/** The two sides' colours, kept apart: an away side that clashes wears its second colour, or plain white or black. */
export function teamColours(home: Football.Crest, away: Football.Crest): Colours {
  const homeFill = home.primary;
  const candidates = [away.primary, away.secondary, "#ffffff", "#111111"];
  const awayFill = candidates.find((colour) => distance(colour, homeFill) > 140 && distance(colour, GRASS) > 70) ?? candidates.find((colour) => distance(colour, homeFill) > 140)!;
  const rimFor = (fill: string, crest: Football.Crest) => {
    const other = fill === crest.primary ? crest.secondary : crest.primary;
    return distance(other, fill) > 80 ? other : luminance(fill) > 0.5 ? "#222" : "#fff";
  };
  const keeperFor = (avoid: string[]) => KEEPERS.find((k) => avoid.every((c) => distance(k, c) > 120)) ?? "#f2e14c";
  const homeKeeper = keeperFor([homeFill, awayFill]);
  return {
    fill: [homeFill, awayFill],
    rim: [rimFor(homeFill, home), rimFor(awayFill, away)],
    ink: [inkFor(homeFill), inkFor(awayFill)],
    keeper: [homeKeeper, keeperFor([homeFill, awayFill, homeKeeper])],
    surround: mix(home.primary, "#121614", 0.62),
    band: mix(home.secondary, "#121614", 0.35)
  };
}
