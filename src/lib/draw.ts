/**
 * The chain draw. The first picker is random; every receiver draws next; the
 * last gift goes back to the first picker. The result is always one circle.
 */
import { namesError } from './names';

export type Session = {
	names: string[];
	/** First picker, then each receiver in the order drawn. */
	chain: string[];
	/** True once the last person has given to the first picker. */
	closed: boolean;
	/** Which gift box was opened for each pair, in order. */
	boxes: number[];
};

export type Pair = { giver: string; receiver: string };

/** Returns an index in [0, n). */
export type Rand = (n: number) => number;

const cryptoWord = () => crypto.getRandomValues(new Uint32Array(1))[0];

/** Unbiased random index: values from the uneven top slice are re-rolled. */
export function randomIndex(n: number, word: () => number = cryptoWord): number {
	const limit = Math.floor(2 ** 32 / n) * n;
	let v = word();
	while (v >= limit) v = word();
	return v % n;
}

export function startSession(names: string[], rand: Rand = randomIndex): Session {
	const error = namesError(names);
	if (error) throw new Error(error);
	return { names: [...names], chain: [names[rand(names.length)]], closed: false, boxes: [] };
}

/** `box` is the gift that was tapped; the name inside is random either way. */
export function drawGift(s: Session, rand: Rand = randomIndex, box = firstUnopened(s)): Session {
	if (s.closed) throw new Error('Every gift has been opened.');
	if (!Number.isInteger(box) || box < 0 || box >= s.names.length || s.boxes.includes(box)) {
		throw new Error('That gift cannot be opened.');
	}
	const boxes = [...s.boxes, box];
	// The first picker is already in the chain, so they stay reserved for last.
	const pool = s.names.filter((n) => !s.chain.includes(n));
	if (pool.length === 0) return { ...s, boxes, closed: true };
	return { ...s, boxes, chain: [...s.chain, pool[rand(pool.length)]] };
}

/** Takes back the most recent gift, for a mis-tap. */
export function undoPick(s: Session): Session {
	if (s.boxes.length === 0) throw new Error('No gift has been opened yet.');
	const boxes = s.boxes.slice(0, -1);
	if (s.closed) return { ...s, boxes, closed: false };
	return { ...s, boxes, chain: s.chain.slice(0, -1) };
}

function firstUnopened(s: Session): number {
	return s.names.findIndex((_, i) => !s.boxes.includes(i));
}

export function isClosed(s: Session): boolean {
	return s.closed;
}

/** Who draws next, or null when the loop is closed. */
export function currentPicker(s: Session): string | null {
	return s.closed ? null : s.chain[s.chain.length - 1];
}

export function pairs(s: Session): Pair[] {
	const out = s.chain.slice(1).map((receiver, i) => ({ giver: s.chain[i], receiver }));
	if (s.closed) out.push({ giver: s.chain[s.chain.length - 1], receiver: s.chain[0] });
	return out;
}

export function giftsLeft(s: Session): number {
	return s.names.length - pairs(s).length;
}
