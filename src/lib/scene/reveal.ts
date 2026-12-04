/** Shared pieces of the gift shows: the box in the spotlight, confetti and big names. */
import { mulberry32, scaleRgb } from './cloud';
import type { Slot } from './layout';
import { cellsPerUnit, speck, unproject, viewOf, type Camera, type Frame, type Item, type P3, type Pose } from './render';
import { giftParts, type GiftParts, type World } from './world';

export const FLY = 0.9;

export const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
export const ease = (t: number) => {
	const x = clamp01(t);
	return x * x * (3 - 2 * x);
};

/** Camera-relative depth of the spotlight: nearer than anything in the scene. */
const SPOT_Z = 4.6;

const closeUps = new WeakMap<World, Map<string, GiftParts>>();

/** A blown-up box needs far denser points than one on the snow. */
function closeUp(world: World, box: number, fineness: number, wrap?: [number, number]): GiftParts {
	let made = closeUps.get(world);
	if (!made) closeUps.set(world, (made = new Map()));
	const key = `${box}|${fineness.toFixed(4)}|${wrap?.join() ?? ''}`;
	let parts = made.get(key);
	if (!parts) {
		const slot = wrap ? { ...world.slots[box], paper: wrap[0], ribbon: wrap[1] } : world.slots[box];
		made.set(key, (parts = giftParts(slot, box, fineness)));
	}
	return parts;
}

export type Spot = {
	parts: GiftParts;
	pose: Pose;
	/** Height of the box where it now is, in world units. */
	reach: number;
};

/**
 * The picked box on its way to centre stage (`fly` 0 → 1). `size` shrinks it,
 * for boxes found inside; `wrap` repaints it.
 */
export function spotlight(f: Frame, cam: Camera, world: World, box: number, yaw: number, fly: number, shake = 0, size = 1, wrap?: [number, number]): Spot {
	const s = world.slots[box];
	const cells = cellsPerUnit(SPOT_Z, cam);
	// Fill a good share of the screen, whichever way it is shaped.
	const full = Math.max(1, Math.min((f.rows * 0.4) / (s.h * 1.45 * cells * cam.aspect), (f.cols * 0.42) / (s.w * 1.4 * cells)));
	const grown = full * size;
	const parts = closeUp(world, box, Math.max(0.0026, 0.75 / (cells * grown)), wrap);

	const pivot = { x: s.x, y: s.h / 2, z: s.z };
	const from = viewOf(pivot, yaw);
	const to = unproject(f.cols / 2, f.rows * 0.54, SPOT_Z, cam);
	const at: P3 = {
		x: from.x + (to.x - from.x) * fly,
		y: from.y + (to.y - from.y) * fly + Math.sin(Math.PI * fly) * 0.5,
		z: from.z + (to.z - from.z) * fly,
	};
	const scale = 1 + (grown - 1) * fly;
	// One full turn on the way up, ending three-quarters on.
	const spin = (Math.PI * 2 + 0.6 - s.yaw) * fly;
	return { parts, pose: { pivot, at, scale, spin, roll: shake }, reach: s.h * scale };
}

export const moved = (pose: Pose, dx: number, dy: number, roll = pose.roll): Pose => ({ ...pose, at: { ...pose.at, x: pose.at.x + dx, y: pose.at.y + dy }, roll });

/** Box, lid and bow, with the bow coming undone (`untie`) and the lid popping (`lid`). */
export function boxItems({ parts, pose, reach }: Spot, untie: number, lid: number): Item[] {
	const items: Item[] = [
		{ cloud: parts.body, pose, boost: 1.12 },
		{ cloud: parts.lid, boost: 1.12, pose: moved(pose, lid * reach * 0.5, lid * reach * 1.2, pose.roll - lid * 1.1) },
	];
	if (untie < 0.97) {
		items.push({
			cloud: parts.bow,
			boost: 1.15,
			pose: {
				...moved(pose, -untie * reach * 1.5, untie * reach * 1.3 + lid * reach, pose.roll + untie * 2.5),
				scale: pose.scale * (1 - untie * 0.65),
				spin: pose.spin + untie * 7,
			},
		});
	}
	return items;
}

const PIECES = '*+#%=~^<>o';
const rand = mulberry32(88);
const CONFETTI = Array.from({ length: 300 }, () => ({
	angle: rand() * Math.PI * 2,
	speed: 0.35 + rand() * 1.5,
	life: 0.9 + rand() * 1.8,
	tint: rand(),
	ch: PIECES[(rand() * PIECES.length) | 0],
}));

/** Wrapping paper flung out from the spotlight. `since` is seconds after the burst. */
export function confetti(f: Frame, slot: Slot, since: number): void {
	for (const p of CONFETTI) {
		if (since > p.life) continue;
		const out = (p.speed * (1 - Math.exp(-2.6 * since))) / 2.6;
		const col = f.cols / 2 + Math.cos(p.angle) * out * f.rows * 2.3;
		const row = f.rows * 0.54 - Math.sin(p.angle) * out * f.rows * 1.1 + since * since * f.rows * 0.13;
		const color = p.tint < 0.45 ? slot.paper : p.tint < 0.75 ? slot.ribbon : p.tint < 0.9 ? 0xffd76a : 0xffffff;
		speck(f, col, row, 60, p.ch, scaleRgb(color, 1.15 - (since / p.life) * 0.55));
	}
}

/** A name as a block of cells, one byte each: 1 inside a letter. */
export type NameArt = {
	w: number;
	h: number;
	mask: Uint8Array;
	/** Which letter each column belongs to. */
	letter?: Uint8Array;
	letters?: string[];
};

export const GOLD: [top: number, bottom: number] = [0xffdf7e, 0xffb648];

export function artOrigin(art: NameArt, cols: number, rows: number) {
	return { left: Math.floor((cols - art.w) / 2), top: Math.floor((rows - art.h) / 2) };
}

/** Empties a cell, so what is written there next reads against the dark. */
export function clearCell(f: Frame, col: number, row: number): void {
	if (col < 0 || row < 0 || col >= f.cols || row >= f.rows) return;
	const i = row * f.cols + col;
	f.ch[i] = 0;
	f.solid[i] = 0;
	f.id[i] = 0;
}

/** Writes one solid or loose cell on top of everything. */
export function putCell(f: Frame, col: number, row: number, ch: string, rgb: number, solid: number): void {
	if (col < 0 || row < 0 || col >= f.cols || row >= f.rows) return;
	const i = row * f.cols + col;
	f.ch[i] = ch.charCodeAt(0);
	f.rgb[i] = rgb;
	f.solid[i] = solid;
	f.id[i] = 0;
	f.z[i] = 100;
}

const SCRAMBLE = '#%&@$?!<>=+*/\\';

/** Writes the name big across the middle, settling left to right out of noise. */
export function stampName(f: Frame, art: NameArt, decode: number, time: number, tones = GOLD): void {
	const { left, top } = artOrigin(art, f.cols, f.rows);
	const each = (paint: (x: number, y: number) => void) => {
		for (let y = 0; y < art.h; y++) for (let x = 0; x < art.w; x++) if (art.mask[y * art.w + x]) paint(x, y);
	};
	// A dark margin first, so the letters read against whatever is behind.
	each((x, y) => {
		for (let dy = -1; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) clearCell(f, left + x + dx, top + y + dy);
	});
	const beat = Math.floor(time * 16);
	each((x, y) => {
		const settled = decode >= 1 || x / art.w < decode;
		const noise = ((x * 73856093) ^ (y * 19349663) ^ (beat * 83492791)) >>> 0;
		const tone = tones[y < art.h / 2 ? 0 : 1];
		if (settled) putCell(f, left + x, top + y, '@', tone, 1);
		else putCell(f, left + x, top + y, SCRAMBLE[noise % SCRAMBLE.length], scaleRgb(0xcfe0ff, 0.45 + (noise % 7) / 14), 0);
	});
}
