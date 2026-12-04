/** Which sound plays when, for each show. The fanfare is separate: it plays when the name is out. */
import {
	NEST_BLIZZARD_AT,
	NEST_LIDS,
	NEST_WIND_AT,
	OPENING_FLARE_AT,
	OPENING_QUIET_AT,
	OPENING_ROLL_AT,
	POP_BURST_AT,
	RIBBON_AT,
	RIBBON_END,
	ROCKET_BOOM_AT,
	ROCKET_GATHER_AT,
	ROCKET_LAUNCH_AT,
	ROLL_STEPS,
	SLAM_LAST,
	slamPlan,
	splitLetters,
	type Show,
} from '../shows';

export type Sound = 'whoosh' | 'rattle' | 'pop' | 'burst' | 'thud' | 'slam' | 'heart' | 'tick' | 'boom' | 'bang' | 'fuse' | 'launch' | 'sparkle' | 'womp' | 'wind' | 'fanfare';

export type Cue = { at: number; sound: Sound };

const cue = (sound: Sound, ...at: number[]): Cue[] => at.map((t) => ({ at: t, sound }));

function opening(): Cue[] {
	const cues: Cue[] = [];
	// The heartbeat quickens along with the star's pulse.
	for (let beat = 0; ; beat++) {
		const target = beat + 0.25;
		const t = (-1.1 + Math.sqrt(1.21 + 0.8 * target)) / 0.4;
		if (t > OPENING_QUIET_AT - 0.15) break;
		cues.push({ at: t, sound: 'heart' });
	}
	// One tick per name, spaced the same way the roll slows down.
	for (let step = 0; step < ROLL_STEPS; step++) {
		const u = 1 - (1 - step / ROLL_STEPS) ** (1 / 2.1);
		cues.push({ at: OPENING_ROLL_AT + u * (OPENING_QUIET_AT - OPENING_ROLL_AT), sound: 'tick' });
	}
	cues.push(...cue('boom', OPENING_FLARE_AT), ...cue('bang', OPENING_FLARE_AT + 0.5, OPENING_FLARE_AT + 0.95, OPENING_FLARE_AT + 1.45));
	return cues;
}

export function cuesFor(show: Show): Cue[] {
	let cues: Cue[];
	if (show.kind === 'opening') cues = opening();
	else if (show.style === 'pop') {
		const falls = slamPlan(splitLetters(show.name), show.seed)
			.filter((t) => t > 0)
			.map((at): Cue => ({ at, sound: at === SLAM_LAST ? 'slam' : 'thud' }));
		cues = [...cue('whoosh', 0, 1.5), ...cue('rattle', 0.95), ...cue('pop', 2.15), ...cue('burst', POP_BURST_AT), ...cue('heart', 5.75, 6.15, 6.5), ...falls];
	} else if (show.style === 'rocket') {
		cues = [...cue('whoosh', 0), ...cue('fuse', 0.9), ...cue('launch', ROCKET_LAUNCH_AT), ...cue('boom', ROCKET_BOOM_AT), ...cue('sparkle', ROCKET_GATHER_AT, ROCKET_GATHER_AT + 0.8)];
	} else if (show.style === 'nest') {
		cues = [
			...cue('whoosh', 0),
			...cue('rattle', 0.9, 2.1, 3.2),
			...cue('pop', ...NEST_LIDS),
			// The groan, for each box that turns out to hold another box.
			...cue('womp', NEST_LIDS[0] + 0.45, NEST_LIDS[1] + 0.45),
			...cue('burst', NEST_BLIZZARD_AT),
			...cue('wind', NEST_BLIZZARD_AT, NEST_WIND_AT),
		];
	} else {
		const ticks = Array.from({ length: 16 }, (_, i) => RIBBON_AT + (i * (RIBBON_END - RIBBON_AT)) / 16);
		cues = [...cue('whoosh', 0), ...cue('pop', 1.5), ...cue('burst', 2.1), ...cue('sparkle', ...ticks), ...cue('boom', RIBBON_END)];
	}
	return cues.sort((a, b) => a.at - b.at);
}
