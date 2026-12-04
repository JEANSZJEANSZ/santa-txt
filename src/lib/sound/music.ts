/** Plays the theme on a few home-made synths, round and round. */
import { LOOP, SCORE, type Note } from './score';

const LEVEL = 0.5;
/** While a show is on, the band steps back so its effects (and silences) land. */
const DUCKED = 0.16;
/** Notes are booked this far ahead; hidden tabs only wake about once a second. */
const AHEAD = 1.5;

const noises = new WeakMap<BaseAudioContext, AudioBuffer>();

function noise(c: BaseAudioContext): AudioBuffer {
	let made = noises.get(c);
	if (!made) {
		made = c.createBuffer(1, c.sampleRate, c.sampleRate);
		const data = made.getChannelData(0);
		for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
		noises.set(c, made);
	}
	return made;
}

const hertz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

function shape(c: BaseAudioContext, out: AudioNode, at: number, length: number, level: number, attack: number, hold = false) {
	const gain = c.createGain();
	gain.gain.setValueAtTime(0.0001, at);
	gain.gain.exponentialRampToValueAtTime(level, at + attack);
	if (hold) gain.gain.setValueAtTime(level, at + length * 0.85);
	gain.gain.exponentialRampToValueAtTime(0.0001, at + length + (hold ? 0.12 : 0));
	gain.connect(out);
	return gain;
}

function filter(c: BaseAudioContext, out: AudioNode, type: BiquadFilterType, frequency: number) {
	const node = c.createBiquadFilter();
	node.type = type;
	node.frequency.value = frequency;
	node.connect(out);
	return node;
}

function osc(c: BaseAudioContext, out: AudioNode, type: OscillatorType, frequency: number, at: number, length: number, detune = 0) {
	const o = c.createOscillator();
	o.type = type;
	o.frequency.setValueAtTime(frequency, at);
	o.detune.value = detune;
	o.connect(out);
	o.start(at);
	o.stop(at + length + 0.2);
	return o;
}

function hit(c: BaseAudioContext, out: AudioNode, at: number, length: number) {
	const src = c.createBufferSource();
	src.buffer = noise(c);
	src.connect(out);
	src.start(at, Math.random() * 0.5);
	src.stop(at + length + 0.02);
}

export function playNote(c: BaseAudioContext, out: AudioNode, n: Note, at: number): void {
	const f = n.midi ? hertz(n.midi) : 0;
	if (n.part === 'pad') {
		// Two slightly detuned saws, softened: wide and warm.
		const body = filter(c, shape(c, out, at, n.for, 0.028, 0.12, true), 'lowpass', 1500);
		for (const cents of [-9, 9]) osc(c, body, 'sawtooth', f, at, n.for, cents);
	} else if (n.part === 'stab') {
		osc(c, filter(c, shape(c, out, at, n.for, 0.022, 0.008), 'lowpass', 2600), 'square', f, at, n.for);
	} else if (n.part === 'bass') {
		const body = shape(c, out, at, n.for, 0.2, 0.012);
		osc(c, body, 'triangle', f, at, n.for);
		osc(c, body, 'sine', f * 2, at, n.for);
	} else if (n.part === 'lead') {
		const voice = filter(c, shape(c, out, at, n.for, 0.07, 0.015, true), 'lowpass', 3400);
		const main = osc(c, voice, 'sawtooth', f, at, n.for, -5);
		const bright = osc(c, voice, 'square', f, at, n.for, 7);
		// Vibrato that creeps in on the longer notes.
		const wobble = c.createOscillator();
		const depth = c.createGain();
		wobble.frequency.value = 5.6;
		depth.gain.setValueAtTime(0, at);
		depth.gain.linearRampToValueAtTime(14, at + 0.45);
		wobble.connect(depth);
		depth.connect(main.detune);
		depth.connect(bright.detune);
		wobble.start(at);
		wobble.stop(at + n.for + 0.2);
		// A glockenspiel doubles it an octave up.
		osc(c, shape(c, out, at, 0.3, 0.03, 0.004), 'sine', f * 2, at, 0.3);
	} else if (n.part === 'bell') {
		// Sleigh bells: a shake of bright noise with a faint ring.
		hit(c, filter(c, shape(c, out, at, n.for, n.for > 0.07 ? 0.07 : 0.04, 0.004), 'highpass', 7200), at, n.for);
		for (const ring of [5274, 6645]) osc(c, shape(c, out, at, n.for, 0.008, 0.003), 'sine', ring, at, n.for);
	} else if (n.part === 'kick') {
		const body = osc(c, shape(c, out, at, n.for, 0.3, 0.005), 'sine', 130, at, n.for);
		body.frequency.exponentialRampToValueAtTime(42, at + n.for);
	} else {
		hit(c, filter(c, shape(c, out, at, n.for, 0.13, 0.003), 'bandpass', 1700), at, n.for);
	}
}

export type Band = { duck(on: boolean): void; stop(): void };

export function startMusic(c: AudioContext, ducked = false): Band {
	const out = c.createGain();
	out.gain.value = ducked ? DUCKED : LEVEL;
	out.connect(c.destination);
	let top = c.currentTime + 0.1;
	let next = 0;

	function book() {
		// After a long sleep, pick up from now rather than playing the backlog at once.
		if (top + SCORE[next].at < c.currentTime - 0.5) top = c.currentTime + 0.1 - SCORE[next].at;
		while (top + SCORE[next].at < c.currentTime + AHEAD) {
			playNote(c, out, SCORE[next], Math.max(c.currentTime, top + SCORE[next].at));
			if (++next === SCORE.length) {
				next = 0;
				top += LOOP;
			}
		}
	}

	book();
	const clock = setInterval(book, 200);

	return {
		duck: (on) => out.gain.setTargetAtTime(on ? DUCKED : LEVEL, c.currentTime, on ? 0.15 : 0.5),
		stop() {
			clearInterval(clock);
			out.disconnect();
		},
	};
}
