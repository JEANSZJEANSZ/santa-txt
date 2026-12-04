/** Show 3: a box inside a box inside a box, a blizzard, and the wind uncovering the name. */
import { NEST_BLIZZARD_AT, NEST_LIDS, NEST_PILED_AT, NEST_WIND, NEST_WIND_AT } from '../shows';
import { mulberry32, scaleRgb } from './cloud';
import type { GiftShow } from './giftShow';
import { speck, type Item } from './render';
import { artOrigin, boxItems, clamp01, clearCell, ease, FLY, GOLD, moved, putCell, spotlight } from './reveal';

const TAU = Math.PI * 2;
const SIZES = [1, 0.64, 0.4];
const WRAPS: ([number, number] | undefined)[] = [undefined, [0xf4f1ea, 0xd63a2f], [0xffc93c, 0x8a1f5c]];
const SNOW = ['.', ':', '*', '\'', ' ', ' '];
/** How far the snowbank reaches beyond the name. */
const PAD_X = 4;
const PAD_Y = 3;

export const nest: GiftShow = {
	fly: (t) => ease(t / FLY),

	shake(t) {
		const since = t - NEST_BLIZZARD_AT;
		const force = since >= 0 && since < 0.6 ? Math.exp(-7 * since) * 4 : 0;
		return [Math.sin(t * 89) * force, Math.cos(t * 71) * force];
	},

	items(f, cam, world, { box, t }, yaw) {
		if (t >= NEST_BLIZZARD_AT) return [];
		const items: Item[] = [];
		SIZES.forEach((size, level) => {
			const opens = NEST_LIDS[level];
			// Each box appears as the one around it opens, and falls away once its own lid is off.
			const appears = level ? NEST_LIDS[level - 1] + 0.3 : 0;
			const falls = level < 2 ? clamp01((t - opens - 0.35) / 0.45) : 0;
			if (t < appears || falls >= 1) return;
			const lid = ease((t - opens) / 0.4);
			// The innermost one rattles longest.
			const waiting = t > Math.max(FLY, appears + 0.3) && t < opens;
			const shake = waiting ? Math.sin(t * 40) * (0.09 + level * 0.04) : 0;
			const hop = level ? Math.sin(clamp01((t - appears) / 0.35) * Math.PI) * 0.35 : 0;
			const spot = spotlight(f, cam, world, box, yaw, ease(t / FLY), shake, size, WRAPS[level]);
			spot.pose = moved(spot.pose, 0, hop * spot.reach - falls * falls * spot.reach * 4, spot.pose.roll + falls * (level ? -1.3 : 1.3));
			items.push(...boxItems(spot, level ? 0 : lid, lid));
		});
		return items;
	},

	sky(f, _world, { t, art }) {
		if (t < NEST_BLIZZARD_AT) return;
		const since = t - NEST_BLIZZARD_AT;
		const wind = clamp01((t - NEST_WIND_AT) / NEST_WIND);

		// The blizzard: a hard burst first, then flakes streaming sideways.
		const rand = mulberry32(909);
		for (let i = 0; i < 520; i++) {
			const a = rand() * TAU;
			const speed = 0.3 + rand();
			const out = ((1 - Math.exp(-3 * since)) / 3) * speed * f.rows * 1.8;
			const drift = since * (4 + rand() * 14) * (1 + (wind > 0 && wind < 1 ? 5 : 0));
			const col = (((f.cols / 2 + Math.cos(a) * out * 2 + drift) % f.cols) + f.cols) % f.cols;
			const row = f.rows * 0.54 + Math.sin(a) * out + Math.sin(since * 2 + i) * 1.2 + since * speed;
			if (since > 1.8 && i % 3) continue;
			speck(f, col, row, 60, i % 9 ? '.' : '*', scaleRgb(0xeaf2ff, 0.6 + (i % 5) / 12));
		}
		if (!art) return;

		const origin = artOrigin(art, f.cols, f.rows);
		const left = origin.left - PAD_X;
		const top = origin.top - PAD_Y;
		const w = art.w + PAD_X * 2;
		const h = art.h + PAD_Y * 2;
		const piling = clamp01(since / (NEST_PILED_AT - NEST_BLIZZARD_AT));
		for (let y = 0; y < h; y++) {
			for (let x = 0; x < w; x++) {
				const noise = (((x * 73856093) ^ (y * 19349663)) >>> 0) % 1000;
				const grain = noise / 1000;
				// Drifted edges, so the bank doesn't read as a box. They stay within the
				// padding, so every letter starts out covered.
				const crest = (PAD_Y - 0.4) * (0.5 + 0.3 * Math.sin(x * 0.21) + 0.2 * Math.sin(x * 0.57 + 2));
				const flank = (PAD_X - 0.5) * (0.5 + 0.5 * Math.sin(y * 0.9 + 1));
				const ends = Math.max(0, 1 - Math.min(x, w - 1 - x) / 12) ** 2 * (PAD_Y - 0.4);
				if (y < Math.min(PAD_Y, Math.max(crest, ends)) || h - 1 - y < Math.min(PAD_Y, ends + crest * 0.4)) continue;
				if (Math.min(x, w - 1 - x) < flank) continue;
				const blown = wind >= 1 || x / w < wind * 1.3 - grain * 0.3;
				const covered = !blown && grain < piling * 1.2;
				const inside = x >= PAD_X && x < w - PAD_X && y >= PAD_Y && y < h - PAD_Y && art.mask[(y - PAD_Y) * art.w + x - PAD_X];
				if (covered) putCell(f, left + x, top + y, SNOW[noise % SNOW.length], scaleRgb(0xd6e6ff, 0.78 + grain * 0.3), 2);
				else if (inside && t >= NEST_BLIZZARD_AT + 0.2) putCell(f, left + x, top + y, '@', GOLD[y - PAD_Y < art.h / 2 ? 0 : 1], 1);
				else if (piling > 0.5) clearCell(f, left + x, top + y);
			}
		}
	},
};
