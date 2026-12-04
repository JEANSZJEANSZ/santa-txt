/** The closing gift: a ribbon of light runs through everyone and back to the start. */
import { RIBBON_AT, RIBBON_END } from '../shows';
import { mixRgb, mulberry32, scaleRgb } from './cloud';
import type { GiftShow } from './giftShow';
import { speck, type Frame } from './render';
import { boxItems, clamp01, confetti, ease, FLY, spotlight } from './reveal';

const TAU = Math.PI * 2;
const BURST_AT = 2.1;

/** Where the i-th person of the chain stands, as fractions of the stage. Clockwise from the top. */
export function ringPoint(i: number, n: number): { x: number; y: number } {
	const a = -Math.PI / 2 + (i / n) * TAU;
	return { x: 0.5 + Math.cos(a) * 0.43, y: 0.5 + Math.sin(a) * 0.43 };
}

export const ribbonProgress = (t: number) => clamp01((t - RIBBON_AT) / (RIBBON_END - RIBBON_AT));

/** The ribbon up to `progress` round the circle; once closed, a spark keeps running. */
export function drawRibbon(f: Frame, count: number, progress: number, time: number): void {
	if (progress <= 0 || count < 2) return;
	const steps = 900;
	const spark = (time * 0.12) % 1;
	for (let k = 0; k <= steps * progress; k++) {
		const u = k / steps;
		// Straight from one person to the next.
		const seg = Math.min(count - 1, Math.floor(u * count));
		const into = u * count - seg;
		const a = ringPoint(seg, count);
		const b = ringPoint((seg + 1) % count, count);
		const col = (a.x + (b.x - a.x) * into) * f.cols;
		const row = (a.y + (b.y - a.y) * into) * f.rows;
		const head = progress < 1 ? progress - u < 0.025 : Math.abs(u - spark) < 0.02;
		const shimmer = 0.75 + 0.25 * Math.sin(u * 90 - time * 6);
		speck(f, col, row, 120, head ? '@' : '~', head ? 0xffffff : scaleRgb(mixRgb(0xff6a4a, 0xffd76a, shimmer), shimmer));
		if (head && progress < 1) for (const d of [-2, -1, 1, 2]) speck(f, col + d, row, 121, '*', 0xfff3c4);
	}
}

export const circle: GiftShow = {
	fly: (t) => ease(t / FLY),

	shake(t) {
		const since = t - RIBBON_END;
		const force = since >= 0 && since < 0.5 ? Math.exp(-8 * since) * 4 : 0;
		return [Math.sin(t * 90) * force, Math.cos(t * 70) * force];
	},

	items(f, cam, world, { box, t }, yaw) {
		if (t >= BURST_AT) return [];
		const shake = t > FLY && t < 1.5 ? Math.sin(t * 40) * 0.1 : 0;
		return boxItems(spotlight(f, cam, world, box, yaw, ease(t / FLY), shake), ease((t - 1.2) / 0.4), ease((t - 1.6) / 0.45));
	},

	sky(f, world, { box, t }) {
		if (t >= BURST_AT) confetti(f, world.slots[box], t - BURST_AT);
		const since = t - RIBBON_END;
		if (since < 0 || since > 2) return;
		const rand = mulberry32(5);
		for (let i = 0; i < 360; i++) {
			const a = rand() * TAU;
			const speed = 0.3 + rand();
			const out = ((1 - Math.exp(-2.5 * since)) / 2.5) * speed * f.rows * 1.4;
			speck(f, f.cols / 2 + Math.cos(a) * out * 1.9, f.rows / 2 + Math.sin(a) * out + since * since * 4, 90, since < 0.6 ? '*' : '+', scaleRgb([0xff6a4a, 0xffd76a, 0x7dffa0, 0x7dd8ff][i % 4], 1.2 - since * 0.45));
		}
	},
};
