/**
 * The opening: the star charges, names roll and slow down, everything goes
 * quiet, then the star flares and the first picker is revealed.
 */
import { mulberry32, mixRgb, scaleRgb } from './cloud';
import { OPENING_FLARE_AT as FLARE_AT, OPENING_LENGTH as OPENING_END, OPENING_QUIET_AT as QUIET_AT, OPENING_ROLL_AT as ROLL_AT, ROLL_STEPS } from '../shows';
import { project, speck, viewOf, type Camera, type Frame, type Item } from './render';
import type { World } from './world';

export { FLARE_AT, OPENING_END, ROLL_STEPS };

const TAU = Math.PI * 2;
const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
const ease = (t: number) => {
	const x = clamp01(t);
	return x * x * (3 - 2 * x);
};

export type Opening = {
	/** How dark the night is, 0–1. */
	dim: number;
	/** How charged the star is, 0–1. */
	charge: number;
	/** Which name of the roll is showing, or -1. */
	step: number;
	/** The held breath before the flare. */
	quiet: boolean;
	/** Seconds since the flare, or -1 before it. */
	flare: number;
	/** Share of the winner's name that has settled. */
	decode: number;
};

export function openingAt(t: number): Opening {
	const flare = t >= FLARE_AT ? t - FLARE_AT : -1;
	const rolling = t >= ROLL_AT && t < QUIET_AT;
	// Fast at first, then each name hangs longer than the one before.
	const u = clamp01((t - ROLL_AT) / (QUIET_AT - ROLL_AT));
	return {
		dim: flare < 0 ? ease(t / ROLL_AT) : 1 - 0.55 * ease(flare / 0.8),
		charge: ease((t - 0.2) / (QUIET_AT - 0.2)),
		step: rolling ? Math.min(ROLL_STEPS - 1, Math.floor(ROLL_STEPS * (1 - (1 - u) ** 2.1))) : -1,
		quiet: t >= QUIET_AT && flare < 0,
		flare,
		decode: clamp01((t - FLARE_AT - 0.25) / (OPENING_END - FLARE_AT - 0.3)),
	};
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/** A step size that visits everyone before repeating, so the roll looks shuffled. */
function strideFor(n: number): number {
	return [7, 5, 3, 11, 13].find((s) => s % n !== 0 && gcd(s, n) === 1) ?? 1;
}

/**
 * The name shown at a step of the roll. The last one is deliberately someone
 * other than the winner, so the flare still surprises.
 */
export function rollName(names: string[], first: string, step: number, seed: number): string {
	const n = names.length;
	const tease = (names.indexOf(first) + 1 + Math.floor(seed * (n - 1))) % n;
	const index = tease - (ROLL_STEPS - 1 - step) * strideFor(n);
	return names[((index % n) + n) % n];
}

/** Which gift lights up at a step of the roll. */
function litGift(step: number, count: number): number {
	return step < 0 || !count ? -1 : (step * strideFor(count)) % count;
}

/** A heartbeat that quickens as the star charges. */
function heartbeat(t: number): number {
	return Math.max(0, Math.sin(TAU * (1.1 * t + 0.2 * t * t))) ** 6;
}

/** The camera jolts when the star goes off. */
export function shaken(cam: Camera, o: Opening): Camera {
	if (o.flare < 0 || o.flare > 0.8) return cam;
	const force = Math.exp(-5.5 * o.flare);
	return { ...cam, ox: cam.ox + Math.sin(o.flare * 71) * 4 * force, oy: cam.oy + Math.cos(o.flare * 53) * 2.5 * force };
}

export function openingItems(world: World, o: Opening, t: number, yaw: number): Item[] {
	const night = o.quiet ? 0.08 : 1 - 0.68 * o.dim;
	const items: Item[] = [{ cloud: world.scenery, boost: night }];
	const lit = litGift(o.step, world.gifts.length);
	world.gifts.forEach(({ body, lid, bow }, i) => {
		let lift = 0;
		let boost = night;
		if (i === lit) {
			lift = 0.24;
			boost = 1.55;
		} else if (o.flare >= 0) {
			// A wave of hops rolls through the pile.
			lift = Math.max(0, Math.sin(o.flare * 7 - i * 0.4)) * 0.3 * Math.exp(-1.3 * o.flare);
			boost = 1 - 0.35 * clamp01(o.flare);
		}
		for (const cloud of [body, lid, bow]) items.push({ cloud, lift, boost });
	});

	const beat = o.flare < 0 && !o.quiet ? heartbeat(t) * o.charge : 0;
	const scale = o.flare >= 0 ? 1.25 + 0.85 * Math.exp(-3.5 * o.flare) : o.quiet ? 0.72 : 1 + 0.32 * o.charge + 0.22 * beat;
	const boost = o.flare >= 0 ? 1.6 : o.quiet ? 0.55 : 1 + 0.5 * beat;
	const pivot = world.starAt;
	// Whole turns by the end of the charge, so it faces front for the flare.
	const spin = o.flare < 0 && !o.quiet ? TAU * 4 * o.charge ** 3 : 0;
	items.push({ cloud: world.star, boost, pose: { pivot, at: viewOf(pivot, yaw), scale, spin, roll: 0 } });
	return items;
}

const rand = mulberry32(2025);
const MOTES = Array.from({ length: 260 }, () => ({ angle: rand() * TAU, speed: 0.5 + rand() * 0.9, offset: rand(), reach: 0.4 + rand() * 0.8 }));
const SPARKS = Array.from({ length: 70 }, (_, i) => ({ angle: (i / 70) * TAU + rand() * 0.2, speed: 0.45 + rand() * 0.65 }));
const FIREWORKS = [
	{ x: 0.2, y: 0.28, at: 0.2, color: 0xff6a4a },
	{ x: 0.8, y: 0.22, at: 0.5, color: 0x6ab8ff },
	{ x: 0.33, y: 0.14, at: 0.95, color: 0xff8fd0 },
	{ x: 0.68, y: 0.34, at: 1.45, color: 0x7dffa0 },
	{ x: 0.12, y: 0.52, at: 1.95, color: 0xffd76a },
	{ x: 0.9, y: 0.5, at: 2.35, color: 0xc79bff },
];
/** Seconds before the fireworks go round again, while everyone cheers. */
const ENCORE = 3.2;

const rayGlyph = (angle: number) => '-\\|/'[Math.round((((angle % Math.PI) + Math.PI) % Math.PI) / (Math.PI / 4)) % 4];

/** Light around the star, drawn over the finished solids. */
export function openingSky(f: Frame, cam: Camera, world: World, o: Opening, t: number, yaw: number): void {
	const star = project(world.starAt, yaw, cam);
	// Cells are tall, so sideways distances need stretching to look round.
	const wide = 1 / cam.aspect;

	if (!o.quiet) {
		const spokes = o.flare >= 0 ? 16 : 8;
		const turn = o.flare >= 0 ? o.flare * 0.35 : t * 0.5 + o.charge ** 3 * 5;
		const length = o.flare >= 0 ? f.rows * 1.6 * ease(o.flare / 0.35) : f.rows * (0.08 + 0.36 * o.charge);
		for (let s = 0; s < spokes; s++) {
			const a = (s / spokes) * TAU + turn;
			for (let d = 5; d < length; d += 1.25) {
				const fade = 1 - d / length;
				// Depth far back: rays only show against open sky.
				speck(f, star.col + Math.cos(a) * d * wide, star.row + Math.sin(a) * d, -100, rayGlyph(a), scaleRgb(0xffe08a, 0.2 + 0.7 * fade));
			}
		}
	}

	if (o.flare < 0 && !o.quiet) {
		// Sparks drawn in toward the star, more and faster as it charges.
		const count = Math.round(MOTES.length * o.charge);
		for (let i = 0; i < count; i++) {
			const m = MOTES[i];
			const p = (t * m.speed * (0.6 + o.charge) + m.offset) % 1;
			const d = (1 - p) ** 1.4 * f.rows * m.reach;
			const a = m.angle + p * 1.6;
			const ch = p > 0.72 ? '*' : p > 0.4 ? '+' : '.';
			speck(f, star.col + Math.cos(a) * d * wide, star.row + Math.sin(a) * d, p > 0.55 ? 40 : -50, ch, mixRgb(0x8fb4ff, 0xfff1b0, p));
		}
	}

	if (o.flare < 0) return;

	if (o.flare < 1.1) {
		const radius = o.flare * f.rows * 1.7;
		const strength = 1 - o.flare / 1.1;
		for (let k = 0; k < 540; k++) {
			const a = (k / 540) * TAU;
			for (let band = 0; band < 3; band++) {
				const d = radius - band * 1.6;
				if (d < 0) continue;
				speck(f, star.col + Math.cos(a) * d * wide, star.row + Math.sin(a) * d, 70, '@*.'[band], scaleRgb(0xfff3c4, strength * (1 - band * 0.25) + 0.15));
			}
		}
	}

	for (const w of FIREWORKS) {
		const age = o.flare < w.at ? -1 : (o.flare - w.at) % ENCORE;
		if (age < 0 || age > 1.2) continue;
		const out = ((1 - Math.exp(-3 * age)) / 3) * f.rows * 0.75;
		for (const p of SPARKS) {
			const col = w.x * f.cols + Math.cos(p.angle) * out * p.speed * wide;
			const row = w.y * f.rows + Math.sin(p.angle) * out * p.speed + age * age * f.rows * 0.07;
			speck(f, col, row, 60, age < 0.35 ? '*' : age < 0.75 ? '+' : '.', scaleRgb(w.color, 1.2 - age * 0.65));
		}
	}

	// One bright flash that fades away; never a strobe.
	if (o.flare < 0.6) {
		const white = 0.8 * (1 - o.flare / 0.6) ** 2;
		for (let i = 0; i < f.ch.length; i++) {
			if (!f.ch[i]) continue;
			f.rgb[i] = mixRgb(f.rgb[i], 0xfff8e0, white);
			f.under[i] = mixRgb(f.under[i], 0xfff8e0, white);
		}
	}
}
