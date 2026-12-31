import { AppWindow, Archive, CircleDot, CloudSun, Cog, Cpu, Droplets, Ellipsis, Fan, Plane, Sparkles, Tornado, Volume1, Wind, Zap, type LucideIcon } from "lucide-react";
import type { Idea, Piece, PowerKind } from "@isputnik/games-engine/aviation/design/pieces";

export const PIECE_ICONS: Record<Piece, LucideIcon> = { body: Plane, wings: Wind, engines: Fan, cockpit: Cpu, gear: CircleDot };
export const POWER_ICONS: Record<PowerKind, LucideIcon> = { fan: Fan, geared: Cog, open: Tornado, many: Ellipsis, hybrid: Zap, hydrogen: Droplets };
export const IDEA_ICONS: Record<Idea, LucideIcon> = { quiet: Volume1, bins: Archive, air: CloudSun, dim: AppWindow, sky: Sparkles };
