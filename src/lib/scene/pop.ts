/** Show 1: the lid pops, then the name's letters crash down one by one. */
import { POP_BURST_AT, SLAM_LAST, slamPlan, splitLetters } from '../shows';
import { mixRgb, scaleRgb } from './cloud';
import type { GiftShow } from './giftShow';
import { speck } from './render';
import { artOrigin, boxItems, clamp01, clearCell, confetti, ease, FLY, GOLD, putCell, spotlight, type NameArt } from './reveal';

const UNTIE_AT = 1.5;
const LID_AT = 2.15;
/** How long a letter takes to fall. */
const FALL = 0.26;

export function unwrapAt(t: number) {
	const untie = ease((t - UNTIE_AT) / 0.55);
	const wobbling = t > FLY && t < POP_BURST_AT;
	return {
		fly: ease(t / FLY),
		shake: wobbling ? Math.sin((t - FLY) * 34) * 0.15 * clamp01((t - FLY) / 0.6) * (1 - untie * 0.55) : 0,
		untie,
		lid: ease((t - LID_AT) / (POP_BURST_AT - LID_AT)),
		/** Seconds since the burst, or -1 before it. */
		burst: t >= POP_BURST_AT ? t - POP_BURST_AT : -1,
	};
}

function planFor(art: NameArt, seed: number) {
	return slamPlan(art.letters ?? splitLetters('?'), seed);
}

export const pop: GiftShow = {
	fly: (t) => unwrapAt(t).fly,

	/** Every landing jolts the screen; the last one hardest. */
	shake(t, { art, seed }) {
		if (!art) return [0, 0];
		let force = 0;
		for (const at of planFor(art, seed)) {
			const since = t - at;
			if (at && since >= 0 && since < 0.35) force = Math.max(force, Math.exp(-11 * since) * (at === SLAM_LAST ? 5 : 2));
		}
		return [Math.sin(t * 97) * force * 0.7, Math.cos(t * 83) * force];
	},

	items(f, cam, world, { box, t }, yaw) {
		const now = unwrapAt(t);
		if (now.burst >= 0) return [];
		return boxItems(spotlight(f, cam, world, box, yaw, now.fly, now.shake), now.untie, now.lid);
	},

	sky(f, world, { box, t, seed, art }) {
		const now = unwrapAt(t);
		if (now.burst < 0) return;
		confetti(f, world.slots[box], now.burst);
		if (!art?.letter || now.burst < 0.2) return;

		const { left, top } = artOrigin(art, f.cols, f.rows);
		const plan = planFor(art, seed);
		for (let y = -2; y <= art.h + 2; y++) for (let x = -3; x < art.w + 3; x++) clearCell(f, left + x, top + y);
		const last = plan.indexOf(SLAM_LAST);

		plan.forEach((at, index) => {
			if (!at) return;
			let x0 = -1;
			let x1 = -1;
			for (let x = 0; x < art.w; x++) {
				if (art.letter![x] !== index) continue;
				if (x0 < 0) x0 = x;
				x1 = x;
			}
			if (x0 < 0) return;
			const since = t - at;
			if (since < -FALL) {
				// An empty slot waiting. The last one throbs with a question mark.
				const held = index === last && t > SLAM_LAST - 1.4;
				const beat = held ? 0.5 + 0.5 * Math.abs(Math.sin(t * 8)) : 0.35;
				for (let x = x0 + 1; x < x1; x++) putCell(f, left + x, top + art.h + 1, '=', scaleRgb(0xcfe0ff, beat), 0);
				if (held) putCell(f, left + Math.round((x0 + x1) / 2), top + Math.floor(art.h / 2), '?', scaleRgb(0xffe08a, beat + 0.3), 0);
				return;
			}
			const drop = since >= 0 ? 0 : Math.round((1 - (1 + since / FALL) ** 2) * (top + art.h));
			const flash = since >= 0 ? Math.max(0, 1 - since / 0.22) : 0;
			for (let y = 0; y < art.h; y++) {
				for (let x = x0; x <= x1; x++) {
					if (!art.mask[y * art.w + x] || art.letter![x] !== index) continue;
					putCell(f, left + x, top + y - drop, '@', mixRgb(GOLD[y < art.h / 2 ? 0 : 1], 0xffffff, flash), 1);
				}
			}
			// Dust thrown out where it lands.
			if (since >= 0 && since < 0.45) {
				const spread = since * 24;
				for (let i = 0; i < 7; i++) {
					for (const side of [-1, 1]) {
						const col = (side < 0 ? left + x0 : left + x1) + side * (spread * (0.4 + i / 7));
						speck(f, col, top + art.h + 1 - since * i * 5, 110, i % 2 ? '*' : '.', scaleRgb(0xffffff, 1 - since * 1.6));
					}
				}
			}
		});
	},
};
