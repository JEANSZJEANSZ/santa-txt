/** Where each participant's gift sits on the snow: arcs in front of the tree. */
import { mulberry32 } from './cloud';

export type Slot = {
	x: number;
	z: number;
	/** Turn around the vertical axis. */
	yaw: number;
	w: number;
	h: number;
	d: number;
	paper: number;
	ribbon: number;
};

export const TREE_RADIUS = 1.05;

const PAPERS: [paper: number, ribbon: number][] = [
	[0xe5432c, 0xffe08a],
	[0x2f7fe0, 0xf4f1ea],
	[0xf0b429, 0xb7242c],
	[0xd9598f, 0xfff0f5],
	[0x8a5cd6, 0xffd76a],
	[0x1fa7a0, 0xff6b4a],
	[0xece7dc, 0xd63a2f],
];

/** Half-width of each arc, in radians from straight ahead. */
const ARC = 1.6;
/** Rows are ovals, wider than deep: screens have room to the sides. */
const STRETCH = 1.75;
/** Rough length of an oval row, relative to a circle of the same depth. */
const LENGTH = 1.3;

export function giftLayout(n: number): Slot[] {
	const rand = mulberry32(1224);
	// Fewer people, bigger boxes.
	const size = n <= 8 ? 0.46 : n <= 24 ? 0.36 : n <= 40 ? 0.3 : 0.25;
	const spacing = size * 1.75;
	const fits = (r: number) => Math.floor((r * ARC * 2 * LENGTH) / spacing) + 1;
	const rows: { r: number; count: number }[] = [];
	let left = n;
	for (let r = TREE_RADIUS + size; left > 0; r += size * 1.75) {
		const count = Math.min(left, fits(r));
		rows.push({ r, count });
		left -= count;
	}

	const slots: Slot[] = [];
	rows.forEach(({ r, count }, row) => {
		const full = fits(r);
		// Spread a part-filled row out a little, without flinging it to the sides.
		const step = Math.min((ARC * 2) / Math.max(1, full - 1), (ARC * 1.5) / Math.max(1, count - 1));
		for (let i = 0; i < count; i++) {
			// Alternate rows sit in the gaps of the row behind.
			const a = (i - (count - 1) / 2) * step + (count === full ? 0 : (row % 2) * step * 0.25);
			const [paper, ribbon] = PAPERS[slots.length % PAPERS.length];
			const w = size * (0.86 + rand() * 0.14);
			slots.push({
				x: Math.sin(a) * r * STRETCH,
				z: Math.cos(a) * r,
				yaw: a * 0.3 + (rand() - 0.5) * 0.7,
				w,
				h: size * (0.62 + rand() * 0.42),
				d: w * (0.8 + rand() * 0.2),
				paper,
				ribbon,
			});
		}
	});
	return slots;
}
