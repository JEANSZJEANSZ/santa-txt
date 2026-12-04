/** The theme: Jingle Bells (Pierpont, 1857), chorus then verse, on chimes. Written here as data; music.ts plays it. */

export type Part = 'pad' | 'stab' | 'bass' | 'lead' | 'bell' | 'kick' | 'clap';

/** `at` and `for` are in seconds from the top of the loop. */
export type Note = { at: number; for: number; part: Part; midi?: number };

export const BPM = 160;
const BEAT = 60 / BPM;
export const BAR = BEAT * 4;

/** Where the i-th eighth note of a bar falls, with a light, sleigh-ride lilt. */
const eighth = (i: number) => BEAT * (Math.floor(i / 2) + (i % 2) * 0.58);

type Chord = { pad: number[]; root: number };

const CHORDS: Record<string, Chord> = {
	D: { pad: [62, 66, 69], root: 38 },
	G: { pad: [59, 62, 67], root: 43 },
	A: { pad: [57, 61, 64], root: 45 },
	E: { pad: [56, 59, 64], root: 40 },
};

/** One line per bar: its chord, then eight eighths of tune (`.` rest, `-` hold). */
const SONG: [chord: string, tune: string][] = [
	// Jingle bells, jingle bells, jingle all the way…
	['D', 'F#5 - F#5 - F#5 - - -'],
	['D', 'F#5 - F#5 - F#5 - - -'],
	['D', 'F#5 - A5 - D5 - - E5'],
	['D', 'F#5 - - - - - - -'],
	['G', 'G5 - G5 - G5 - - G5'],
	['D', 'G5 - F#5 - F#5 - F#5 F#5'],
	['E', 'F#5 - E5 - E5 - F#5 -'],
	['A', 'E5 - - - A5 - - -'],
	['D', 'F#5 - F#5 - F#5 - - -'],
	['D', 'F#5 - F#5 - F#5 - - -'],
	['D', 'F#5 - A5 - D5 - - E5'],
	['D', 'F#5 - - - - - - -'],
	['G', 'G5 - G5 - G5 - - G5'],
	['D', 'G5 - F#5 - F#5 - F#5 F#5'],
	['A', 'A5 - A5 - G5 - E5 -'],
	['D', 'D5 - - - - - - -'],
	// Dashing through the snow…
	['D', 'A4 - F#5 - E5 - D5 -'],
	['D', 'A4 - - - - - A4 A4'],
	['D', 'A4 - F#5 - E5 - D5 -'],
	['G', 'B4 - - - - - - -'],
	['G', 'B4 - G5 - F#5 - E5 -'],
	['A', 'C#5 - - - - - - -'],
	['A', 'A5 - A5 - G5 - E5 -'],
	['D', 'F#5 - - - - - - -'],
	['D', 'A4 - F#5 - E5 - D5 -'],
	['D', 'A4 - - - - - - -'],
	['D', 'A4 - F#5 - E5 - D5 -'],
	['G', 'B4 - - - - - B4 -'],
	['G', 'B4 - G5 - F#5 - E5 -'],
	['A', 'A5 - A5 - A5 - A5 -'],
	['A', 'B5 - A5 - G5 - E5 -'],
	['D', 'D5 - - - A5 - - -'],
];

export const BARS = SONG.length;
export const LOOP = BARS * BAR;

const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function pitch(name: string): number {
	const sharp = name[1] === '#' ? 1 : 0;
	return 12 * (Number(name.at(-1)) + 1) + STEPS[name[0]] + sharp;
}

function write(): Note[] {
	const notes: Note[] = [];
	SONG.forEach(([name, tune], bar) => {
		const top = bar * BAR;
		const { pad, root } = CHORDS[name];
		const add = (part: Part, at: number, length: number, midi?: number) => notes.push({ part, at: top + at, for: length, midi });

		for (const midi of pad) add('pad', 0, BAR, midi);
		// Chords on the back beat.
		for (const beat of [1, 3]) {
			for (const midi of pad) add('stab', beat * BEAT, BEAT * 0.4, midi + 12);
			add('clap', beat * BEAT, 0.1);
		}
		// A walking bounce: root, fifth, octave, fifth, then a nudge into the next bar.
		[0, 7, 12, 7].forEach((step, beat) => add('bass', beat * BEAT, BEAT * 0.7, root + step));
		add('bass', eighth(7), BEAT * 0.3, root + 7);
		add('kick', 0, 0.2);
		add('kick', 2 * BEAT, 0.2);
		for (let i = 0; i < 8; i++) add('bell', eighth(i), i % 2 ? 0.09 : 0.05);

		const slots = tune.split(' ');
		slots.forEach((slot, i) => {
			if (slot === '.' || slot === '-') return;
			let end = i + 1;
			while (slots[end] === '-') end++;
			add('lead', eighth(i), (end === 8 ? BAR : eighth(end)) - eighth(i), pitch(slot));
		});
	});
	return notes.sort((a, b) => a.at - b.at);
}

export const SCORE: Note[] = write();
