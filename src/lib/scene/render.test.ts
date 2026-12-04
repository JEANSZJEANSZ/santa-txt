import { describe, expect, test } from 'vitest';
import { createCloud } from './cloud';
import { createFrame, fitCamera, giftAt, renderClouds, speck, GIFT_ID } from './render';
import { renderWorld, SWAY } from './stage';
import { buildWorld } from './world';

const ASPECT = 0.57;

function square(z: number, rgb: number, id: number) {
	const c = createCloud();
	for (let x = -0.4; x <= 0.4; x += 0.02) for (let y = 0.6; y <= 1.4; y += 0.02) c.add(x, y, z, 0, 0, 1, rgb, id);
	return c.done();
}

function visibleCells(frame: ReturnType<typeof createFrame>, id: number): number {
	return frame.id.reduce((n, v) => n + (v === id ? 1 : 0), 0);
}

describe('renderClouds', () => {
	const bounds = [
		{ x: -1, y: 0, z: 0 },
		{ x: 1, y: 2, z: 0 },
	];

	test('draws the nearer surface over the farther one', () => {
		const frame = createFrame(80, 40);
		const cam = fitCamera(bounds, 80, 40, ASPECT, 0);
		renderClouds(frame, cam, [{ cloud: square(0.5, 0xff0000, 7) }, { cloud: square(-0.5, 0x0000ff, 8) }], 0);
		const mid = Math.floor(cam.oy - 1 * cam.scale * cam.aspect) * 80 + Math.floor(cam.ox);
		expect(visibleCells(frame, 7)).toBeGreaterThan(0);
		expect(frame.id[mid]).toBe(7);
		expect((frame.rgb[mid] >> 16) & 255).toBeGreaterThan(frame.rgb[mid] & 255);
	});

	test('leaves untouched cells empty', () => {
		const frame = createFrame(80, 40);
		renderClouds(frame, fitCamera(bounds, 80, 40, ASPECT, 0), [], 0);
		expect(frame.ch.every((c) => c === 0)).toBe(true);
	});
});

describe('speck', () => {
	test('a snowflake in front of a surface keeps that surface behind it', () => {
		const frame = createFrame(4, 2);
		frame.solid[1] = 1;
		frame.rgb[1] = 0x117733;
		frame.z.fill(-Infinity);
		speck(frame, 1, 0, 5, '*', 0xffffff);
		speck(frame, 1, 0, 6, '+', 0xeeeeee);
		expect(frame.under[1]).toBe(0x117733);
		expect(frame.solid[1]).toBe(3);
	});

	test('a snowflake against the sky has nothing behind it', () => {
		const frame = createFrame(4, 2);
		frame.z.fill(-Infinity);
		speck(frame, 2, 1, 5, '*', 0xffffff);
		expect(frame.solid[6]).toBe(0);
	});
});

describe('giftAt', () => {
	test('finds the gift under a cell, or -1', () => {
		const frame = createFrame(20, 10);
		frame.id[5 * 20 + 8] = GIFT_ID + 3;
		expect(giftAt(frame, 8, 5)).toBe(3);
		expect(giftAt(frame, 9, 5)).toBe(3);
		expect(giftAt(frame, 16, 5)).toBe(-1);
		expect(giftAt(frame, -4, 99)).toBe(-1);
	});
});

describe('renderWorld', () => {
	const sizes = [
		{ n: 3, cols: 200, rows: 64, min: 12 },
		{ n: 20, cols: 200, rows: 64, min: 8 },
		{ n: 60, cols: 200, rows: 64, min: 4 },
		{ n: 20, cols: 90, rows: 80, min: 2 },
	];

	for (const { n, cols, rows, min } of sizes) {
		test(`${n} gifts on a ${cols}×${rows} grid are all visible through the whole sway`, () => {
			const world = buildWorld(n);
			const frame = createFrame(cols, rows);
			const cam = fitCamera(world.bounds, cols, rows, ASPECT, SWAY);
			for (const yaw of [-SWAY, 0, SWAY]) {
				renderWorld(frame, cam, world, { yaw, time: 0, opened: [], hover: -1 });
				for (let i = 0; i < n; i++) expect(visibleCells(frame, GIFT_ID + i), `gift ${i} at yaw ${yaw}`).toBeGreaterThanOrEqual(min);
			}
		});
	}

	test('an opened gift is gone from the snow', () => {
		const world = buildWorld(5);
		const frame = createFrame(160, 56);
		const cam = fitCamera(world.bounds, 160, 56, ASPECT, SWAY);
		renderWorld(frame, cam, world, { yaw: 0, time: 0, opened: [1, 3], hover: -1 });
		expect(visibleCells(frame, GIFT_ID + 1)).toBe(0);
		expect(visibleCells(frame, GIFT_ID + 3)).toBe(0);
		expect(visibleCells(frame, GIFT_ID + 0)).toBeGreaterThan(0);
	});

	test('keeps the star at the top of the tree inside the grid', () => {
		const world = buildWorld(20);
		const frame = createFrame(160, 56);
		const cam = fitCamera(world.bounds, 160, 56, ASPECT, SWAY);
		renderWorld(frame, cam, world, { yaw: 0, time: 0, opened: [], hover: -1 });
		const starRow = Math.floor(frame.id.findIndex((v) => v === world.starId) / 160);
		expect(starRow).toBeGreaterThanOrEqual(0);
		expect(starRow).toBeLessThan(12);
	});

	test('snow keeps falling as time passes', () => {
		const world = buildWorld(5);
		const cam = fitCamera(world.bounds, 120, 50, ASPECT, SWAY);
		const a = createFrame(120, 50);
		const b = createFrame(120, 50);
		renderWorld(a, cam, world, { yaw: 0, time: 0, opened: [], hover: -1 });
		renderWorld(b, cam, world, { yaw: 0, time: 1, opened: [], hover: -1 });
		expect(a.ch).not.toEqual(b.ch);
	});
});
