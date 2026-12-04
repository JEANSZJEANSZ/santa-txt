import { describe, expect, test } from 'vitest';
import { FLARE_AT, OPENING_END, openingAt, rollName, ROLL_STEPS } from './opening';
import { createFrame, fitCamera, GIFT_ID } from './render';
import { renderWorld, SWAY } from './stage';
import { buildWorld } from './world';

const times = Array.from({ length: 800 }, (_, i) => (i / 800) * OPENING_END);

describe('openingAt', () => {
	test('starts calm: no names, no flare', () => {
		expect(openingAt(0)).toMatchObject({ dim: 0, charge: 0, step: -1, flare: -1, decode: 0 });
	});

	test('rolls through every step, in order', () => {
		const steps = [...new Set(times.map((t) => openingAt(t).step).filter((s) => s >= 0))];
		expect(steps).toEqual(Array.from({ length: ROLL_STEPS }, (_, i) => i));
	});

	test('slows down as it goes, to draw out the suspense', () => {
		const held = (step: number) => times.filter((t) => openingAt(t).step === step).length;
		expect(held(ROLL_STEPS - 1)).toBeGreaterThan(held(2) * 4);
	});

	test('holds a quiet beat with no name just before the flare', () => {
		expect(openingAt(FLARE_AT - 0.1)).toMatchObject({ step: -1, flare: -1, quiet: true });
	});

	test('flares, then spells out the first picker and stays', () => {
		expect(openingAt(FLARE_AT).flare).toBe(0);
		expect(openingAt(FLARE_AT).decode).toBe(0);
		expect(openingAt(OPENING_END).decode).toBe(1);
		expect(openingAt(OPENING_END + 100).decode).toBe(1);
	});
});

describe('rollName', () => {
	for (const n of [3, 4, 20]) {
		const names = Array.from({ length: n }, (_, i) => `P${i}`);
		test(`with ${n} people never shows a name twice running, and does not stop on the winner`, () => {
			for (const first of names) {
				for (const seed of [0, 0.37, 0.999]) {
					const seen = Array.from({ length: ROLL_STEPS }, (_, s) => rollName(names, first, s, seed));
					seen.forEach((name, i) => i && expect(name).not.toBe(seen[i - 1]));
					expect(seen.at(-1)).not.toBe(first);
				}
			}
		});
	}
});

describe('the opening scene', () => {
	const world = buildWorld(20);
	const cam = fitCamera(world.bounds, 200, 64, 0.57, SWAY);

	function shot(t: number) {
		const f = createFrame(200, 64);
		renderWorld(f, cam, world, { yaw: 0, time: 2, opened: [], hover: -1, opening: { t } });
		return f;
	}
	const brightness = (f: ReturnType<typeof createFrame>, only: (i: number) => boolean) => {
		let sum = 0;
		let n = 0;
		f.rgb.forEach((c, i) => {
			if (!f.ch[i] || !only(i)) return;
			sum += (c >> 16) + ((c >> 8) & 255) + (c & 255);
			n++;
		});
		return sum / (n || 1);
	};
	const filled = (f: ReturnType<typeof createFrame>) => f.ch.reduce((n, c) => n + (c ? 1 : 0), 0);

	test('darkens the night while the star chooses', () => {
		const snow = (f: ReturnType<typeof createFrame>) => brightness(f, (i) => f.solid[i] === 2);
		expect(snow(shot(FLARE_AT - 0.1))).toBeLessThan(snow(shot(0)) * 0.6);
	});

	test('fills the sky when the star flares', () => {
		expect(filled(shot(FLARE_AT + 0.35))).toBeGreaterThan(filled(shot(FLARE_AT - 0.1)) + 400);
	});

	test('keeps every gift on the snow afterwards', () => {
		const f = shot(OPENING_END);
		for (let i = 0; i < 20; i++) expect(f.id.includes(GIFT_ID + i), `gift ${i}`).toBe(true);
	});
});
