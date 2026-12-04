/** Keeps the names and the running draw in this browser, so a refresh loses nothing. */
import type { Session } from './draw';
import { namesError } from './names';

export type Saved = { draft: string; session: Session | null };

const KEY = 'ascii-santa:v1';

const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

function validSession(v: unknown): Session | null {
	if (!v || typeof v !== 'object') return null;
	const { names, chain, closed } = v as Record<string, unknown>;
	if (!isStrings(names) || !isStrings(chain) || typeof closed !== 'boolean') return null;
	if (namesError(names)) return null;
	if (chain.length < 1 || new Set(chain).size !== chain.length) return null;
	if (!chain.every((n) => names.includes(n))) return null;
	if (closed && chain.length !== names.length) return null;
	const opened = closed ? chain.length : chain.length - 1;
	// Draws saved before boxes were tracked open them left to right.
	const boxes = (v as Record<string, unknown>).boxes ?? Array.from({ length: opened }, (_, i) => i);
	if (!Array.isArray(boxes) || boxes.length !== opened || new Set(boxes).size !== opened) return null;
	if (!boxes.every((b) => Number.isInteger(b) && b >= 0 && b < names.length)) return null;
	return { names, chain, closed, boxes: boxes as number[] };
}

export function serialize(saved: Saved): string {
	return JSON.stringify(saved);
}

export function parseSaved(text: string | null): Saved {
	const empty: Saved = { draft: '', session: null };
	if (!text) return empty;
	try {
		const raw = JSON.parse(text) as Record<string, unknown> | null;
		if (!raw) return empty;
		return { draft: typeof raw.draft === 'string' ? raw.draft : '', session: validSession(raw.session) };
	} catch {
		return empty;
	}
}

export function load(): Saved {
	try {
		return parseSaved(localStorage.getItem(KEY));
	} catch {
		return parseSaved(null);
	}
}

export function save(saved: Saved): void {
	try {
		localStorage.setItem(KEY, serialize(saved));
	} catch {
		/* private mode or full storage: the draw still works, it just isn't kept */
	}
}
