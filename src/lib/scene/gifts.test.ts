import { describe, expect, test } from 'vitest';
import { LENGTH, NEST_BLIZZARD_AT, NEST_WIND_AT, ROCKET_BOOM_AT, SLAM_LAST, type GiftStyle } from '../shows';
import { createFrame, fitCamera, GIFT_ID, type Frame } from './render';
import type { NameArt } from './reveal';
import { ringPoint, ribbonProgress } from './ring';
import { renderWorld, SWAY, type View } from './stage';
import { buildWorld } from './world';

const COLS = 200;
const ROWS = 64;
/** Four letters, each a solid 8×8 block with a gap between. */
const ART: NameArt = (() => {
	const w = 40;
	const h = 8;
	const mask = new Uint8Array(w * h);
	const letter = new Uint8Array(w);
	for (let x = 0; x < w; x++) {
		letter[x] = Math.floor(x / 10);
		for (let y = 0; y < h; y++) mask[y * w + x] = x % 10 < 8 ? 1 : 0;
	}
	return { w, h, mask, letter, letters: ['C', 'a', 'r', 'a'] };
})();

const world = buildWorld(20);
const cam = fitCamera(world.bounds, COLS, ROWS, 0.57, SWAY);
const BOX = 6;

function shot(style: GiftStyle, t: number, extra: Partial<NonNullable<View['reveal']>> = {}) {
	const f = createFrame(COLS, ROWS);
	renderWorld(f, cam, world, { yaw: 0, time: 1, opened: [BOX], hover: -1, reveal: { box: BOX, style, t, seed: 0.4, art: ART, ...extra } });
	return f;
}

/** Share of a letter's cells (or all letters) standing solid in place. */
function standing(f: Frame, letter?: number) {
	const left = Math.floor((COLS - ART.w) / 2);
	const top = Math.floor((ROWS - ART.h) / 2);
	let solid = 0;
	let total = 0;
	for (let y = 0; y < ART.h; y++) {
		for (let x = 0; x < ART.w; x++) {
			if (!ART.mask[y * ART.w + x] || (letter !== undefined && ART.letter![x] !== letter)) continue;
			total++;
			const i = (top + y) * COLS + left + x;
			if (f.solid[i] === 1 && f.id[i] === 0) solid++;
		}
	}
	return solid / total;
}

describe('lid pop with letter slam', () => {
	test('still has the first letter missing while the others stand', () => {
		const f = shot('pop', SLAM_LAST - 0.5);
		expect(standing(f, 0)).toBeLessThan(0.1);
		for (const i of [1, 2, 3]) expect(standing(f, i)).toBeGreaterThan(0.9);
	});

	test('ends with the whole name', () => {
		expect(standing(shot('pop', LENGTH.pop))).toBe(1);
	});
});

describe('rocket with firework writing', () => {
	test('leaves the sky empty of box and name for a beat', () => {
		const f = shot('rocket', ROCKET_BOOM_AT - 0.2);
		expect(f.id.includes(GIFT_ID + BOX)).toBe(false);
		expect(standing(f)).toBeLessThan(0.1);
	});

	test('is still shapeless just after the bang', () => {
		expect(standing(shot('rocket', ROCKET_BOOM_AT + 0.7))).toBeLessThan(0.2);
	});

	test('pulls together into the name', () => {
		expect(standing(shot('rocket', LENGTH.rocket))).toBe(1);
	});
});

describe('box in a box with a blizzard', () => {
	test('buries the name for a moment', () => {
		expect(standing(shot('nest', NEST_WIND_AT - 0.1))).toBeLessThan(0.05);
	});

	test('blows it clear by itself, without keeping anyone waiting', () => {
		expect(NEST_WIND_AT - NEST_BLIZZARD_AT).toBeLessThanOrEqual(1.2);
		expect(standing(shot('nest', LENGTH.nest))).toBe(1);
	});
});

describe('the closing circle', () => {
	test('places the first picker at the top and everyone apart', () => {
		expect(ringPoint(0, 8).x).toBeCloseTo(0.5);
		expect(ringPoint(0, 8).y).toBeLessThan(0.15);
		const spots = new Set(Array.from({ length: 20 }, (_, i) => JSON.stringify(ringPoint(i, 20))));
		expect(spots.size).toBe(20);
	});

	test('runs the ribbon round once', () => {
		expect(ribbonProgress(0)).toBe(0);
		expect(ribbonProgress(4.4)).toBeGreaterThan(0.2);
		expect(ribbonProgress(4.4)).toBeLessThan(0.8);
		expect(ribbonProgress(LENGTH.circle)).toBe(1);
	});

	test('draws more ribbon as it goes', () => {
		const ink = (progress: number) => {
			const f = createFrame(COLS, ROWS);
			renderWorld(f, cam, world, { yaw: 0, time: 1, opened: [], hover: -1, ring: { count: 20, progress } });
			return f.ch.reduce((n, c) => n + (c === '~'.charCodeAt(0) ? 1 : 0), 0);
		};
		expect(ink(0)).toBe(0);
		expect(ink(1)).toBeGreaterThan(ink(0.3) + 50);
	});
});
