/** Geometry of the Christmas night: tree, snowy ground and one gift per person. */
import { createCloud, mixRgb, mulberry32, scaleRgb, type Cloud, type CloudBuilder } from './cloud';
import { giftLayout, TREE_RADIUS, type Slot } from './layout';
import { GIFT_ID, GROUND_ID } from './render';

const TRUNK_ID = 5;
export const STAR_ID = 6;
const BAUBLE_ID = 20;

const TAU = Math.PI * 2;
const STAR_Y = 3.14;

/** Spacing between surface points, in world units. */
const FINE = 0.019;

/** Three tiers, widest at the bottom, as in the sketch. */
const TIERS = [
	{ y0: 0.56, y1: 1.6, r: 1.05 },
	{ y0: 1.18, y1: 2.2, r: 0.83 },
	{ y0: 1.8, y1: 2.88, r: 0.6 },
];

/** Apart on purpose: the bow comes undone and the lid flies off. */
export type GiftParts = { body: Cloud; lid: Cloud; bow: Cloud };

export type World = {
	scenery: Cloud;
	star: Cloud;
	/** Centre of the star. */
	starAt: { x: number; y: number; z: number };
	/** One gift per participant, indexed like the gift slots. */
	gifts: GiftParts[];
	slots: Slot[];
	/** Points the camera must keep in frame. */
	bounds: { x: number; y: number; z: number }[];
	starId: number;
};

function fray(angle: number, tier: number): number {
	return 1 + 0.07 * Math.sin(angle * 11 + tier * 2) + 0.04 * Math.sin(angle * 23 + tier);
}

function addTree(c: CloudBuilder, rand: () => number) {
	TIERS.forEach((t, tier) => {
		const height = t.y1 - t.y0;
		const slant = Math.hypot(height, t.r);
		for (let s = 0; s <= slant; s += FINE) {
			const k = s / slant; // 0 at the rim, 1 at the tip
			const radius = t.r * (1 - k) + 0.015;
			const steps = Math.max(6, Math.ceil((TAU * radius) / FINE));
			for (let i = 0; i < steps; i++) {
				const a = ((i + rand() * 0.8) / steps) * TAU;
				const f = fray(a, tier);
				const droop = (1 - k) ** 3 * 0.07 * (f - 0.9) * 6;
				const r = radius * f;
				const needle = mixRgb(0x07552c, 0x2fae5b, Math.min(1, k * 0.55 + rand() * 0.5));
				c.add(Math.sin(a) * r, t.y0 + k * height - droop, Math.cos(a) * r, Math.sin(a) * height, t.r, Math.cos(a) * height, needle, 2 + tier);
			}
		}
		// A dusting of snow along each rim.
		for (let i = 0; i < 520; i++) {
			const a = rand() * TAU;
			const k = rand() * 0.07;
			const r = t.r * (1 - k) * fray(a, tier) + 0.012;
			if (Math.sin(a * 5 + tier * 1.7) < -0.35) continue;
			c.add(Math.sin(a) * r, t.y0 + k * height + 0.02, Math.cos(a) * r, Math.sin(a) * 0.4, 1, Math.cos(a) * 0.4, 0xdce9ff, 2 + tier);
		}
	});

	for (let y = 0; y < 0.64; y += FINE) {
		for (let i = 0; i < 52; i++) {
			const a = (i / 52) * TAU;
			c.add(Math.sin(a) * 0.2, y, Math.cos(a) * 0.2, Math.sin(a), 0, Math.cos(a), i % 9 < 2 ? 0x5a3418 : 0x8a5526, TRUNK_ID);
		}
	}
}

function addSphere(c: CloudBuilder, x: number, y: number, z: number, radius: number, color: number, id: number, glow: number) {
	const n = Math.max(30, Math.round((4 * Math.PI * radius * radius) / (FINE * FINE * 0.7)));
	for (let i = 0; i < n; i++) {
		const v = 1 - (2 * (i + 0.5)) / n;
		const s = Math.sqrt(1 - v * v);
		const a = i * 2.399963;
		const nx = Math.cos(a) * s;
		const nz = Math.sin(a) * s;
		c.add(x + nx * radius, y + v * radius, z + nz * radius, nx, v, nz, color, id, glow);
	}
}

function addDecorations(c: CloudBuilder, rand: () => number) {
	const colors = [0xff4b3a, 0xffc93c, 0x4aa8ff, 0xff7fc0, 0xf4f1ea, 0xb083ff];
	let n = 0;
	TIERS.forEach((t, tier) => {
		const count = 9 - tier * 2;
		for (let i = 0; i < count; i++) {
			const a = ((i + rand() * 0.5) / count) * TAU + tier * 0.4;
			const k = 0.1 + rand() * 0.32;
			const r = t.r * (1 - k) * fray(a, tier) + 0.035;
			const color = colors[n % colors.length];
			addSphere(c, Math.sin(a) * r, t.y0 + k * (t.y1 - t.y0), Math.cos(a) * r, 0.07, color, BAUBLE_ID + n, 0.45);
			n++;
		}
	});
}

function insideStar(x: number, y: number): boolean {
	const r = Math.hypot(x, y);
	const sector = TAU / 5;
	const a = ((Math.atan2(x, y) % sector) + sector) % sector;
	const half = Math.abs(a - sector / 2) / (sector / 2); // 1 at a tip, 0 between tips
	return r <= 0.14 + (0.4 - 0.14) * half ** 1.6;
}

function addStar(c: CloudBuilder) {
	for (let x = -0.4; x <= 0.4; x += 0.012) {
		for (let y = -0.4; y <= 0.4; y += 0.012) {
			if (!insideStar(x, y)) continue;
			for (const z of [-0.035, 0.035]) c.add(x, STAR_Y + y, z, x, y, z * 6, 0xffd84a, STAR_ID, 0.9);
		}
	}
}

type Oval = { rx: number; rz: number };

/** Just big enough to carry every gift, plus a margin of open snow. */
function groundFor(slots: Slot[]): Oval {
	const rx = Math.max(3.4, ...slots.map((s) => Math.abs(s.x) + 1));
	const rz = Math.max(2.3, ...slots.map((s) => s.z + 0.75));
	return { rx, rz };
}

function addGround(c: CloudBuilder, ground: Oval, slots: Slot[], rand: () => number) {
	const step = 0.032;
	for (let x = -ground.rx; x <= ground.rx; x += step) {
		for (let z = -ground.rz; z <= ground.rz; z += step) {
			const px = x + (rand() - 0.5) * step;
			const pz = z + (rand() - 0.5) * step;
			const r = Math.hypot(px, pz);
			const edge = Math.hypot(px / ground.rx, pz / ground.rz);
			// The rim breaks up into scattered flakes and sinks into the dark.
			if (edge > 1 || (edge > 0.78 && rand() < (edge - 0.78) / 0.22)) continue;
			const drift = Math.sin(px * 2.3 + pz * 1.1) * 0.5 + Math.sin(px * 0.9 - pz * 2.7) * 0.5;
			const y = -0.05 + drift * 0.035;
			let shade = 0.92 + drift * 0.08 + (rand() - 0.5) * 0.08;
			shade *= 1 - Math.max(0, edge - 0.55) * 1.35;
			// Soft contact shadows under the tree and the gifts.
			if (r < 1.1) shade *= 0.55 + 0.4 * (r / 1.1);
			for (const s of slots) {
				const d = Math.hypot(px - s.x, pz - s.z) / s.w;
				if (d < 1) shade *= 0.62 + 0.38 * d;
			}
			c.add(px, y, pz, -Math.cos(px * 2.3 + pz * 1.1) * 0.15, 1, 0.12, scaleRgb(0xcfe0ff, Math.max(0.08, shade)), GROUND_ID);
		}
	}
}

export function giftParts(s: Slot, index: number, fineness = FINE): GiftParts {
	const body = createCloud();
	const lid = createCloud();
	const bow = createCloud();
	const id = GIFT_ID + index;
	const cos = Math.cos(s.yaw);
	const sin = Math.sin(s.yaw);
	const put = (c: CloudBuilder, x: number, y: number, z: number, nx: number, ny: number, nz: number, color: number) =>
		c.add(s.x + x * cos + z * sin, y, s.z - x * sin + z * cos, nx * cos + nz * sin, ny, -nx * sin + nz * cos, color, id);
	const hw = s.w / 2;
	const hd = s.d / 2;
	const band = s.w * 0.1;
	const step = Math.min(fineness, s.w / 18);

	// Lid.
	for (let x = -hw; x <= hw; x += step)
		for (let z = -hd; z <= hd; z += step) put(lid, x, s.h, z, 0, 1, 0, Math.abs(x) < band || Math.abs(z) < band ? s.ribbon : s.paper);
	// Sides, with a shadow line where the lid sits.
	for (let y = 0; y <= s.h; y += step) {
		const paper = Math.abs(y - s.h * 0.76) < FINE ? scaleRgb(s.paper, 0.55) : s.paper;
		const c = y > s.h * 0.76 ? lid : body;
		for (let x = -hw; x <= hw; x += step) for (const side of [-1, 1]) put(c, x, y, side * hd, 0, 0, side, Math.abs(x) < band ? s.ribbon : paper);
		for (let z = -hd; z <= hd; z += step) for (const side of [-1, 1]) put(c, side * hw, y, z, side, 0, 0, Math.abs(z) < band ? s.ribbon : paper);
	}
	// Bow: two loops leaning away from a knot.
	const loop = s.w * 0.2;
	for (let a = 0; a < TAU; a += step / loop) {
		for (let t = -band * 0.7; t <= band * 0.7; t += step) {
			for (const side of [-1, 1]) {
				const x = side * (loop + Math.cos(a) * loop);
				const y = s.h + loop * 0.62 + Math.sin(a) * loop * 0.62 + (x * side) / 6;
				put(bow, x, y, t, Math.cos(a) * side, Math.sin(a), 0.5, s.ribbon);
			}
		}
	}
	return { body: body.done(), lid: lid.done(), bow: bow.done() };
}

export function buildWorld(count: number): World {
	const rand = mulberry32(2512);
	const slots = giftLayout(count);
	const scenery = createCloud();
	const ground = groundFor(slots);
	addGround(scenery, ground, slots, rand);
	addTree(scenery, rand);
	addDecorations(scenery, rand);
	const star = createCloud();
	addStar(star);

	// Framed on the tree and the full set of gifts, so the camera never zooms as boxes disappear.
	const bounds = [
		{ x: 0, y: STAR_Y + 0.42, z: 0 },
		{ x: -TREE_RADIUS, y: 0.56, z: 0 },
		{ x: TREE_RADIUS, y: 0.56, z: 0 },
		{ x: 0, y: -0.05, z: ground.rz * 0.97 },
	];
	for (const s of slots) {
		for (const x of [-s.w / 2, s.w / 2]) {
			bounds.push({ x: s.x + x, y: 0, z: s.z + s.d / 2 }, { x: s.x + x, y: s.h * 1.35, z: s.z });
		}
	}
	return { scenery: scenery.done(), star: star.done(), starAt: { x: 0, y: STAR_Y, z: 0 }, gifts: slots.map((s, i) => giftParts(s, i)), slots, bounds, starId: STAR_ID };
}
