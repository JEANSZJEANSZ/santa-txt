import { describe, expect, test } from 'vitest';
import { createFrame, fitCamera, GIFT_ID, type Frame } from './render';
import { POP_BURST_AT as BURST_AT } from '../shows';
import { unwrapAt } from './pop';
import { stampName, type NameArt } from './reveal';
import { renderWorld, SWAY } from './stage';
import { buildWorld } from './world';

describe('unwrapAt', () => {
	test('starts with the box still on the snow', () => {
		expect(unwrapAt(0)).toMatchObject({ fly: 0, untie: 0, lid: 0, burst: -1 });
	});

	test('runs in order: fly, untie, lid, burst', () => {
		expect(unwrapAt(1.2).fly).toBe(1);
		expect(unwrapAt(1.2).untie).toBe(0);
		expect(unwrapAt(1.8).untie).toBeGreaterThan(0);
		expect(unwrapAt(1.8).lid).toBe(0);
		expect(unwrapAt(2.35).lid).toBeGreaterThan(0);
		expect(unwrapAt(2.35).burst).toBe(-1);
		expect(unwrapAt(BURST_AT + 0.05).burst).toBeGreaterThanOrEqual(0);
	});
});

/** A solid bar, 20 cells wide and 4 tall. */
const BAR: NameArt = { w: 20, h: 4, mask: new Uint8Array(80).fill(1) };

function barCells(f: Frame) {
	const left = Math.floor((f.cols - BAR.w) / 2);
	const top = Math.floor((f.rows - BAR.h) / 2);
	const cells: number[] = [];
	for (let y = 0; y < BAR.h; y++) for (let x = 0; x < BAR.w; x++) cells.push((top + y) * f.cols + left + x);
	return cells;
}

describe('stampName', () => {
	test('settles from left to right', () => {
		const f = createFrame(60, 20);
		stampName(f, BAR, 0.5, 0);
		const cells = barCells(f);
		expect(f.solid[cells[0]]).toBe(1);
		expect(f.solid[cells[19]]).toBe(0);
		expect(f.ch[cells[19]]).not.toBe(0);
	});

	test('is fully solid once decoded', () => {
		const f = createFrame(60, 20);
		stampName(f, BAR, 1, 0);
		expect(barCells(f).every((i) => f.solid[i] === 1)).toBe(true);
	});

	test('keeps scrambling the unsettled part', () => {
		const a = createFrame(60, 20);
		const b = createFrame(60, 20);
		stampName(a, BAR, 0, 0);
		stampName(b, BAR, 0, 0.5);
		expect(a.ch).not.toEqual(b.ch);
	});

	test('clears a dark margin around the letters', () => {
		const f = createFrame(60, 20);
		f.ch.fill(35);
		f.solid.fill(1);
		stampName(f, BAR, 1, 0);
		expect(f.ch[barCells(f)[0] - 1]).toBe(0);
		expect(f.ch[0]).toBe(35);
	});

	test('stays inside a grid smaller than the name', () => {
		expect(() => stampName(createFrame(10, 3), BAR, 1, 0)).not.toThrow();
	});
});

describe('the unwrapping scene', () => {
	const world = buildWorld(20);
	const cam = fitCamera(world.bounds, 200, 64, 0.57, SWAY);
	const BOX = 6;

	function shot(t: number) {
		const f = createFrame(200, 64);
		renderWorld(f, cam, world, { yaw: 0.1, time: 2, opened: [BOX], hover: -1, reveal: { box: BOX, t, style: 'pop', seed: 0.4 } });
		const cells = [...f.id.keys()].filter((i) => f.id[i] === GIFT_ID + BOX);
		const col = cells.reduce((s, i) => s + (i % 200), 0) / (cells.length || 1);
		const row = cells.reduce((s, i) => s + Math.floor(i / 200), 0) / (cells.length || 1);
		return { f, count: cells.length, col, row };
	}

	test('flies the picked box to the middle of the screen, much bigger', () => {
		const rest = shot(0);
		const up = shot(1.1);
		expect(rest.count).toBeGreaterThan(0);
		expect(up.count).toBeGreaterThan(rest.count * 5);
		expect(Math.abs(up.col - 100)).toBeLessThan(8);
		expect(Math.abs(up.row - 34)).toBeLessThan(10);
	});

	test('the box is gone after the burst, leaving confetti', () => {
		const after = shot(BURST_AT + 0.4);
		expect(after.count).toBe(0);
		const before = shot(BURST_AT - 0.01);
		expect(before.count).toBeGreaterThan(0);
	});

	test('other gifts stay where they are', () => {
		expect(shot(1.1).f.id.includes(GIFT_ID + 0)).toBe(true);
	});
});
