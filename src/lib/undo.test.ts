import { describe, expect, test } from 'vitest';
import { currentPicker, drawGift, giftsLeft, isClosed, pairs, startSession, undoPick } from './draw';

const NAMES = ['Ana', 'Ben', 'Cara'];
const first = () => 0;

describe('undoPick', () => {
	test('takes back the last pick: same picker, box back on the snow', () => {
		const one = drawGift(startSession(NAMES, first), first, 2);
		const two = drawGift(one, first, 0);
		expect(undoPick(two)).toEqual(one);
	});

	test('reopens a closed circle without losing earlier picks', () => {
		let s = startSession(NAMES, first);
		for (const box of [0, 1, 2]) s = drawGift(s, first, box);
		const back = undoPick(s);
		expect(isClosed(back)).toBe(false);
		expect(currentPicker(back)).toBe('Cara');
		expect(pairs(back)).toHaveLength(2);
		expect(giftsLeft(back)).toBe(1);
		expect(back.boxes).toEqual([0, 1]);
	});

	test('keeps the first picker when the first pick is undone', () => {
		const start = startSession(NAMES, () => 1);
		expect(undoPick(drawGift(start, first, 1))).toEqual(start);
	});

	test('has nothing to undo before the first gift', () => {
		expect(() => undoPick(startSession(NAMES, first))).toThrow();
	});
});
