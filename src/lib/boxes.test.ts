import { describe, expect, test } from 'vitest';
import { drawGift, isClosed, startSession } from './draw';
import { parseSaved, serialize } from './storage';

const NAMES = ['Ana', 'Ben', 'Cara', 'Dev'];
const first = () => 0;

describe('opened gift boxes', () => {
	test('a new draw has every box unopened', () => {
		expect(startSession(NAMES, first).boxes).toEqual([]);
	});

	test('remembers which box was tapped', () => {
		const s = drawGift(startSession(NAMES, first), first, 2);
		expect(s.boxes).toEqual([2]);
	});

	test('takes the first unopened box when none is named', () => {
		let s = drawGift(startSession(NAMES, first), first, 0);
		s = drawGift(s, first);
		expect(s.boxes).toEqual([0, 1]);
	});

	test('refuses a box that is already open or does not exist', () => {
		const s = drawGift(startSession(NAMES, first), first, 2);
		expect(() => drawGift(s, first, 2)).toThrow();
		expect(() => drawGift(s, first, 4)).toThrow();
		expect(() => drawGift(s, first, -1)).toThrow();
	});

	test('the closing gift opens the last box', () => {
		let s = startSession(NAMES, first);
		for (const box of [3, 1, 0, 2]) s = drawGift(s, first, box);
		expect(isClosed(s)).toBe(true);
		expect(s.boxes).toEqual([3, 1, 0, 2]);
	});

	test('survives saving', () => {
		const session = drawGift(startSession(NAMES, first), first, 3);
		expect(parseSaved(serialize({ draft: '', session })).session?.boxes).toEqual([3]);
	});

	test('a draw saved before boxes were tracked keeps going', () => {
		const old = JSON.stringify({ draft: '', session: { names: NAMES, chain: ['Ana', 'Ben', 'Cara'], closed: false } });
		expect(parseSaved(old).session?.boxes).toEqual([0, 1]);
	});

	test('drops a saved draw whose boxes do not match the gifts opened', () => {
		const bad = JSON.stringify({ draft: '', session: { names: NAMES, chain: ['Ana', 'Ben'], closed: false, boxes: [1, 1] } });
		expect(parseSaved(bad).session).toBeNull();
	});
});
