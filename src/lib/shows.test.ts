import { describe, expect, test } from 'vitest';
import { cuesFor } from './sound/cues';
import { resultsText } from './results';
import { LENGTH, nextStyle, slamPlan, SLAM_LAST, splitLetters, type GiftStyle } from './shows';

describe('nextStyle', () => {
	test('never repeats a show twice running, and uses all three', () => {
		const seen = new Set<GiftStyle>();
		let last: GiftStyle | null = null;
		for (let i = 0; i < 200; i++) {
			const next: GiftStyle = nextStyle(last, false);
			expect(next).not.toBe(last);
			expect(next).not.toBe('circle');
			seen.add(next);
			last = next;
		}
		expect(seen.size).toBe(3);
	});

	test('gives the closing gift its own moment', () => {
		expect(nextStyle('pop', true)).toBe('circle');
	});
});

describe('splitLetters', () => {
	test('keeps Thai vowels and tone marks with their consonant', () => {
		expect(splitLetters('ที่รัก')).toEqual(['ที่', 'รั', 'ก']);
	});
});

describe('slamPlan', () => {
	const letters = splitLetters('Cara Lee');

	test('saves the first letter for last', () => {
		for (const seed of [0, 0.3, 0.99]) {
			const at = slamPlan(letters, seed);
			expect(at[0]).toBe(SLAM_LAST);
			at.slice(1).forEach((t, i) => letters[i + 1] !== ' ' && expect(t).toBeLessThan(SLAM_LAST - 1));
		}
	});

	test('drops every letter at its own moment, and never a space', () => {
		const at = slamPlan(letters, 0.5);
		expect(at[4]).toBe(0);
		const times = at.filter((t) => t > 0);
		expect(new Set(times).size).toBe(7);
		expect(Math.max(...times)).toBeLessThan(LENGTH.pop);
	});

	test('does not always drop them in reading order', () => {
		const orders = [0.1, 0.35, 0.6, 0.85].map((seed) => slamPlan(splitLetters('Christopher'), seed).join());
		expect(new Set(orders).size).toBeGreaterThan(1);
	});

	test('copes with a one-letter name', () => {
		expect(slamPlan(['A'], 0.2)).toEqual([SLAM_LAST]);
	});
});

describe('resultsText', () => {
	test('lists who gives to whom, ready to paste', () => {
		expect(
			resultsText([
				{ giver: 'Ana', receiver: 'Ben' },
				{ giver: 'Ben', receiver: 'Ana' },
			]),
		).toBe('Secret Santa — who gives to whom\n1. Ana → Ben\n2. Ben → Ana');
	});
});

describe('cuesFor', () => {
	const base = { box: 0, name: 'Cara', seed: 0.4, start: 0 };

	test('thuds once for each letter of a slam', () => {
		const cues = cuesFor({ kind: 'gift', style: 'pop', ...base });
		expect(cues.filter((c) => c.sound === 'thud' || c.sound === 'slam')).toHaveLength(4);
		expect(cues.find((c) => c.sound === 'slam')?.at).toBe(SLAM_LAST);
	});

	test('booms when the star flares, after a silence', () => {
		const cues = cuesFor({ kind: 'opening', names: ['A', 'B', 'C'], name: 'A', seed: 0.2, start: 0 });
		const boom = cues.find((c) => c.sound === 'boom')!;
		expect(cues.filter((c) => c.sound === 'tick').length).toBeGreaterThan(20);
		expect(cues.some((c) => c.at > boom.at - 0.5 && c.at < boom.at)).toBe(false);
	});

	test('every show has sound, in order, inside its own length', () => {
		for (const style of ['pop', 'rocket', 'nest', 'circle'] as const) {
			const cues = cuesFor({ kind: 'gift', style, ...base });
			expect(cues.length).toBeGreaterThan(2);
			cues.forEach((c, i) => {
				expect(c.at).toBeLessThanOrEqual(LENGTH[style]);
				if (i) expect(c.at).toBeGreaterThanOrEqual(cues[i - 1].at);
			});
		}
	});
});
