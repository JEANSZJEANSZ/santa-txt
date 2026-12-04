/** One frame of the whole night: solid clouds, then stars, falling snow and whatever show is on. */
import type { GiftStyle } from '../shows';
import { mulberry32, scaleRgb } from './cloud';
import type { Act, GiftShow } from './giftShow';
import { nest } from './nest';
import { openingAt, openingItems, openingSky, shaken } from './opening';
import { pop } from './pop';
import { project, renderClouds, speck, type Camera, type Frame, type Item } from './render';
import { stampName, type NameArt } from './reveal';
import { circle, drawRibbon } from './ring';
import { rocket } from './rocket';
import type { World } from './world';

/** The camera rocks this far to each side (radians), so no gift goes behind the tree. */
export const SWAY = 0.16;

export const GIFT_SHOWS: Record<GiftStyle, GiftShow> = { pop, rocket, nest, circle };

export type View = {
	yaw: number;
	/** Seconds. */
	time: number;
	opened: number[];
	/** Gift under the pointer or keyboard focus, or -1. */
	hover: number;
	/** The gift being unwrapped, and by which show. */
	reveal?: Act & { style: GiftStyle };
	/** The star choosing the first picker. `art` is whichever name is up. */
	opening?: { t: number; art?: NameArt };
	/** The circle of givers: how many, and how far round the ribbon has run. */
	ring?: { count: number; progress: number };
};

const rand = mulberry32(31);
const FLAKES = Array.from({ length: 420 }, () => ({
	x: (rand() - 0.5) * 8.5,
	y: rand() * 4.6,
	z: (rand() - 0.5) * 7,
	speed: 0.16 + rand() * 0.3,
	phase: rand() * 6.28,
	big: rand(),
}));
const GLINT = [
	[-1, 0, '-'],
	[1, 0, '-'],
	[0, -1, '|'],
] as const;
const STARS = Array.from({ length: 150 }, () => ({ x: rand(), y: rand() * 0.72, phase: rand() * 6.28, rate: 0.5 + rand() * 2, big: rand() }));

export function renderWorld(f: Frame, base: Camera, world: World, v: View): void {
	const start = v.opening ? openingAt(v.opening.t) : null;
	const act = v.reveal;
	const show = act ? GIFT_SHOWS[act.style] : null;
	const spotlit = act && show ? show.fly(act.t) : 0;
	let cam = start ? shaken(base, start) : base;
	if (act && show?.shake) {
		const [dx, dy] = show.shake(act.t, act);
		cam = { ...cam, ox: cam.ox + dx, oy: cam.oy + dy };
	}
	// The camera settles and the night dims while something is in the spotlight.
	const yaw = start ? v.yaw * Math.max(0, 1 - v.opening!.t) : v.yaw * (1 - spotlit);
	const dim = 1 - 0.55 * spotlit;

	const items: Item[] = [{ cloud: world.scenery, boost: dim }];
	world.gifts.forEach(({ body, lid, bow }, i) => {
		if (v.opened.includes(i) || i === act?.box) return;
		const style = i === v.hover ? { lift: 0.13, boost: 1.3 } : { boost: dim };
		for (const cloud of [body, lid, bow]) items.push({ cloud, ...style });
	});
	if (act && show) items.push(...show.items(f, cam, world, act, yaw));
	items.push({ cloud: world.star, boost: dim });
	renderClouds(f, cam, start ? openingItems(world, start, v.opening!.t, yaw) : items, yaw);

	for (const s of STARS) {
		const col = Math.floor(s.x * f.cols);
		const row = Math.floor(s.y * f.rows);
		if (f.ch[row * f.cols + col]) continue;
		const light = 0.25 + 0.3 * (0.5 + 0.5 * Math.sin(v.time * s.rate + s.phase));
		speck(f, col, row, -1e6, s.big > 0.93 ? '+' : '.', scaleRgb(0xdfe6f2, s.big > 0.93 ? light + 0.25 : light));
	}

	for (const k of FLAKES) {
		const y = (((k.y - v.time * k.speed) % 4.6) + 4.6) % 4.6;
		const x = k.x + Math.sin(v.time * 0.7 + k.phase) * 0.16;
		const p = project({ x, y: y - 0.05, z: k.z }, yaw, cam);
		const glyph = k.big > 0.9 ? '*' : k.big > 0.65 ? '+' : '.';
		speck(f, p.col, p.row, p.depth, glyph, scaleRgb(0xffffff, 0.6 + 0.3 * Math.max(0, Math.min(1, (p.depth + 3) / 6))));
	}

	// A glint runs over the star.
	const top = project({ ...world.starAt, z: 0.1 }, yaw, cam);
	const reach = 7 + Math.round(Math.sin(v.time * 2.4) * 1.5);
	for (const [dx, dy, glyph] of start ? [] : GLINT) {
		for (let step = reach; step < reach + 2; step++) {
			speck(f, top.col + dx * step * 1.4, top.row + dy * step * 0.8, 1, glyph, scaleRgb(0xffe9a3, 0.75));
		}
	}

	if (v.opening && start) {
		openingSky(f, cam, world, start, v.opening.t, yaw);
		const art = v.opening.art;
		// Rolling names are pale; only the winner gets the gold.
		if (art && start.step >= 0) stampName(f, art, 1, v.opening.t, [0xe8f0ff, 0xa9bfe8]);
		else if (art && start.flare > 0.12) stampName(f, art, start.decode, v.opening.t);
	}

	if (v.ring) drawRibbon(f, v.ring.count, v.ring.progress, v.time);
	if (act && show) show.sky(f, world, act);
}
