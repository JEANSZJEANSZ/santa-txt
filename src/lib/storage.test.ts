import { describe, expect, test } from 'vitest';
import { drawGift, startSession } from './draw';
import { parseSaved, serialize } from './storage';

const session = drawGift(
	startSession(['Ana', 'Ben', 'Cara'], () => 0),
	() => 0,
);

describe('saved session', () => {
	test('survives a round trip', () => {
		expect(parseSaved(serialize({ draft: 'Ana\nBen\nCara', session }))).toEqual({ draft: 'Ana\nBen\nCara', session });
	});

	test('starts empty when nothing was saved', () => {
		expect(parseSaved(null)).toEqual({ draft: '', session: null });
	});

	test('starts empty on corrupt text', () => {
		expect(parseSaved('{nope')).toEqual({ draft: '', session: null });
	});

	test('keeps the draft but drops a session that breaks the draw rules', () => {
		const bad = JSON.stringify({ draft: 'Ana', session: { names: ['Ana', 'Ben', 'Cara'], chain: ['Ana', 'Zed'], closed: false } });
		expect(parseSaved(bad)).toEqual({ draft: 'Ana', session: null });
	});

	test('drops a session marked closed before everyone was drawn', () => {
		const bad = JSON.stringify({ draft: '', session: { ...session, closed: true } });
		expect(parseSaved(bad).session).toBeNull();
	});
});
