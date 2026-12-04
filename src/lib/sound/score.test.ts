import { describe, expect, test } from 'vitest';
import { BAR, BARS, BPM, LOOP, SCORE, type Part } from './score';

const inBar = (bar: number, part: Part) => SCORE.filter((n) => n.part === part && n.at >= bar * BAR - 1e-6 && n.at < (bar + 1) * BAR - 1e-6);

describe('the theme', () => {
	test('is upbeat, and long enough not to grate', () => {
		expect(BPM).toBeGreaterThanOrEqual(140);
		expect(LOOP).toBeGreaterThan(20);
		expect(LOOP).toBeCloseTo(BARS * BAR);
	});

	test('is in order and fits inside its loop', () => {
		SCORE.forEach((n, i) => {
			expect(n.at).toBeGreaterThanOrEqual(i ? SCORE[i - 1].at : 0);
			expect(n.at).toBeLessThan(LOOP);
			expect(n.for).toBeGreaterThan(0);
		});
	});

	test('keeps the whole band going in every bar', () => {
		for (let bar = 0; bar < BARS; bar++) {
			expect(inBar(bar, 'pad').length).toBeGreaterThanOrEqual(3);
			expect(inBar(bar, 'bass').length).toBeGreaterThanOrEqual(4);
			expect(inBar(bar, 'bell').length).toBe(8);
			expect(inBar(bar, 'kick').length).toBeGreaterThanOrEqual(2);
			expect(inBar(bar, 'clap').length).toBe(2);
		}
	});

	test('swings: the off-beats land late', () => {
		const [first, second] = inBar(0, 'bell');
		expect(second.at - first.at).toBeGreaterThan(BAR / 8 + 0.02);
	});

	test('sings in D major', () => {
		const scale = [2, 4, 6, 7, 9, 11, 1];
		const lead = SCORE.filter((n) => n.part === 'lead');
		expect(lead.length).toBeGreaterThan(40);
		for (const n of lead) expect(scale).toContain(n.midi! % 12);
	});
});
