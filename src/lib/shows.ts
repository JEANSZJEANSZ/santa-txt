/** Which show plays when a gift is opened, and the clock each one runs on (seconds). */
import { randomIndex, type Rand } from './draw';

export type GiftStyle = 'pop' | 'rocket' | 'nest' | 'circle';

/** A set piece the stage plays from `start` (ms): the opening, or a gift being unwrapped. */
export type Show =
	| { kind: 'opening'; names: string[]; name: string; seed: number; start: number }
	| { kind: 'gift'; style: GiftStyle; box: number; name: string; seed: number; start: number };

export const OPENING_ROLL_AT = 0.9;
export const OPENING_QUIET_AT = 4.8;
export const OPENING_FLARE_AT = 5.4;
export const OPENING_LENGTH = 6.9;
export const ROLL_STEPS = 30;

/** Lid pop: the box bursts here, then letters fall. */
export const POP_BURST_AT = 2.6;
export const SLAM_FIRST = 3.3;
export const SLAM_SPREAD = 2.1;
export const SLAM_LAST = 6.9;

export const ROCKET_LAUNCH_AT = 2;
export const ROCKET_GONE_AT = 2.7;
export const ROCKET_BOOM_AT = 3.45;
export const ROCKET_GATHER_AT = 4.5;

export const NEST_LIDS = [1.4, 2.6, 3.9];
export const NEST_BLIZZARD_AT = 4.3;
/** The snow has finished piling up over the name. */
export const NEST_PILED_AT = 4.9;
export const NEST_WIND_AT = 5.3;
export const NEST_WIND = 1.2;

export const RIBBON_AT = 2.4;
export const RIBBON_END = 6.4;

/** Seconds until each show has given up its name. */
export const LENGTH: Record<GiftStyle, number> = {
	pop: 7.4,
	rocket: 6.8,
	nest: NEST_WIND_AT + NEST_WIND,
	circle: 7.2,
};

export const showLength = (show: Show) => (show.kind === 'opening' ? OPENING_LENGTH : LENGTH[show.style]);

const ROTATION: GiftStyle[] = ['pop', 'rocket', 'nest'];

/** A random show, never the same twice running. The closing gift has its own. */
export function nextStyle(last: GiftStyle | null, closing: boolean, rand: Rand = randomIndex): GiftStyle {
	if (closing) return 'circle';
	const choices = ROTATION.filter((s) => s !== last);
	return choices[rand(choices.length)];
}

/** A name as the letters a person sees: marks stay with the character they sit on. */
export function splitLetters(name: string): string[] {
	return Array.from(new Intl.Segmenter().segment(name), (s) => s.segment);
}

/**
 * When each letter lands (0 for spaces). They fall in a jumbled order and the
 * first letter is saved for last, after a long held breath.
 */
export function slamPlan(letters: string[], seed: number): number[] {
	const solid = letters.map((_, i) => i).filter((i) => letters[i].trim());
	const [first, ...rest] = solid;
	let state = Math.floor(seed * 2147483646) + 1;
	for (let i = rest.length - 1; i > 0; i--) {
		state = (state * 48271) % 2147483647;
		const j = state % (i + 1);
		[rest[i], rest[j]] = [rest[j], rest[i]];
	}
	const at = letters.map(() => 0);
	rest.forEach((letter, k) => (at[letter] = SLAM_FIRST + (rest.length > 1 ? (k * SLAM_SPREAD) / (rest.length - 1) : 0)));
	if (first !== undefined) at[first] = SLAM_LAST;
	return at;
}
