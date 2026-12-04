import { describe, expect, test } from 'vitest';
import { giftLayout, TREE_RADIUS } from './layout';

const COUNTS = [3, 5, 12, 20, 33, 60];

describe('giftLayout', () => {
	test('makes one gift per participant', () => {
		for (const n of COUNTS) expect(giftLayout(n)).toHaveLength(n);
	});

	test('never overlaps two gifts', () => {
		for (const n of COUNTS) {
			const slots = giftLayout(n);
			for (let i = 0; i < n; i++)
				for (let j = i + 1; j < n; j++) {
					const a = slots[i];
					const b = slots[j];
					expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual((a.w + b.w) / 2);
				}
		}
	});

	test('keeps gifts around the tree, toward the viewer', () => {
		for (const n of COUNTS)
			for (const s of giftLayout(n)) {
				expect(Math.hypot(s.x, s.z)).toBeGreaterThan(TREE_RADIUS);
				expect(s.z).toBeGreaterThan(-0.6);
			}
	});

	test('is the same every time, so a refresh keeps every box in place', () => {
		expect(giftLayout(20)).toEqual(giftLayout(20));
	});
});
