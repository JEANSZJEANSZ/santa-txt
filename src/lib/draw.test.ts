import { describe, expect, test } from 'vitest';
import { currentPicker, drawGift, giftsLeft, isClosed, pairs, randomIndex, startSession, type Session } from './draw';

const NAMES = ['Ana', 'Ben', 'Cara', 'Dev', 'Eli'];

/** Always picks the first candidate. */
const first = () => 0;

function playThrough(names: string[], rand?: (n: number) => number): Session {
	let s = startSession(names, rand);
	let guard = 0;
	while (!isClosed(s)) {
		s = drawGift(s, rand);
		if (++guard > names.length) throw new Error('never closed');
	}
	return s;
}

describe('startSession', () => {
	test('picks the first picker with the random source', () => {
		const s = startSession(NAMES, () => 2);
		expect(currentPicker(s)).toBe('Cara');
	});

	test('starts with one gift per participant and no pairs', () => {
		const s = startSession(NAMES, first);
		expect(giftsLeft(s)).toBe(5);
		expect(pairs(s)).toEqual([]);
	});

	test('refuses fewer than 3 names', () => {
		expect(() => startSession(['Ana', 'Ben'], first)).toThrow();
	});
});

describe('drawGift', () => {
	test('the receiver becomes the next picker', () => {
		const s = drawGift(startSession(NAMES, first), first);
		expect(pairs(s)).toEqual([{ giver: 'Ana', receiver: 'Ben' }]);
		expect(currentPicker(s)).toBe('Ben');
		expect(giftsLeft(s)).toBe(4);
	});

	test('never offers the first picker or anyone already chosen', () => {
		const offered: number[] = [];
		const spy = (n: number) => {
			offered.push(n);
			return n - 1;
		};
		playThrough(NAMES, spy);
		// first picker out of 5, then pools of 4, 3, 2, 1; the closing gift needs no draw
		expect(offered).toEqual([5, 4, 3, 2, 1]);
	});

	test('the last gift closes the loop back to the first picker', () => {
		const s = playThrough(NAMES, first);
		expect(pairs(s).at(-1)).toEqual({ giver: 'Eli', receiver: 'Ana' });
		expect(giftsLeft(s)).toBe(0);
		expect(currentPicker(s)).toBeNull();
	});

	test('does not change the session it was given', () => {
		const before = startSession(NAMES, first);
		drawGift(before, first);
		expect(pairs(before)).toEqual([]);
	});

	test('refuses to draw after the loop is closed', () => {
		const s = playThrough(NAMES, first);
		expect(() => drawGift(s, first)).toThrow();
	});

	test('with real randomness everyone gives once and receives once, in one circle', () => {
		const names = Array.from({ length: 20 }, (_, i) => `P${i}`);
		for (let run = 0; run < 200; run++) {
			const list = pairs(playThrough(names));
			const next = new Map(list.map((p) => [p.giver, p.receiver]));
			expect(list).toHaveLength(20);
			expect(next.size).toBe(20);
			expect(new Set(next.values()).size).toBe(20);
			let at = list[0].giver;
			const seen = new Set<string>();
			while (!seen.has(at)) {
				seen.add(at);
				at = next.get(at)!;
			}
			expect(seen.size).toBe(20);
		}
	});
});

describe('randomIndex', () => {
	test('rejects values that would bias the result', () => {
		// 2^32 is not a multiple of 3, so the very top value must be re-rolled.
		const words = [0xffffffff, 4];
		expect(randomIndex(3, () => words.shift()!)).toBe(1);
	});

	test('stays inside the range', () => {
		for (let i = 0; i < 500; i++) {
			const v = randomIndex(7);
			expect(v).toBeGreaterThanOrEqual(0);
			expect(v).toBeLessThan(7);
		}
	});
});
