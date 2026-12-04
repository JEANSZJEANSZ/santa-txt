/** Sound effects synthesised on the spot with WebAudio, over the theme tune. */
import type { Cue, Sound } from './cues';
import { startMusic, type Band } from './music';

const KEY = 'ascii-santa:sound';

let audio: AudioContext | null = null;
let bus: GainNode | null = null;
let hiss: AudioBuffer | null = null;
let band: Band | null = null;
let ducked = false;
let on = read();

function read(): boolean {
	try {
		return localStorage.getItem(KEY) !== 'off';
	} catch {
		return true;
	}
}

function context(): AudioContext | null {
	if (!on || typeof AudioContext === 'undefined') return null;
	audio ??= new AudioContext();
	if (audio.state === 'suspended') void audio.resume();
	return audio;
}

function output(c: AudioContext): GainNode {
	if (!bus) {
		bus = c.createGain();
		bus.gain.value = 0.7;
		bus.connect(c.destination);
	}
	return bus;
}

type Voice = { from: number; to?: number; at: number; for: number; level: number };

function envelope(c: AudioContext, v: Voice, attack = 0.008) {
	const gain = c.createGain();
	gain.gain.setValueAtTime(0.0001, v.at);
	gain.gain.exponentialRampToValueAtTime(v.level, v.at + attack);
	gain.gain.exponentialRampToValueAtTime(0.0001, v.at + v.for);
	gain.connect(output(c));
	return gain;
}

function tone(c: AudioContext, type: OscillatorType, v: Voice) {
	const osc = c.createOscillator();
	osc.type = type;
	osc.frequency.setValueAtTime(v.from, v.at);
	if (v.to) osc.frequency.exponentialRampToValueAtTime(v.to, v.at + v.for);
	osc.connect(envelope(c, v));
	osc.start(v.at);
	osc.stop(v.at + v.for + 0.05);
}

function noise(c: AudioContext, type: BiquadFilterType, v: Voice, attack?: number) {
	if (!hiss) {
		hiss = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
		const data = hiss.getChannelData(0);
		for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
	}
	const src = c.createBufferSource();
	src.buffer = hiss;
	src.loop = true;
	const filter = c.createBiquadFilter();
	filter.type = type;
	filter.frequency.setValueAtTime(v.from, v.at);
	if (v.to) filter.frequency.exponentialRampToValueAtTime(v.to, v.at + v.for);
	src.connect(filter).connect(envelope(c, v, attack));
	src.start(v.at);
	src.stop(v.at + v.for + 0.05);
}

const RECIPES: Record<Sound, (c: AudioContext, at: number) => void> = {
	whoosh: (c, at) => noise(c, 'bandpass', { from: 250, to: 2600, at, for: 0.7, level: 0.35 }, 0.3),
	rattle: (c, at) => {
		for (let i = 0; i < 7; i++) noise(c, 'highpass', { from: 2500, at: at + i * 0.075, for: 0.05, level: 0.16 });
	},
	pop: (c, at) => {
		tone(c, 'sine', { from: 180, to: 720, at, for: 0.14, level: 0.45 });
		noise(c, 'lowpass', { from: 1800, at, for: 0.1, level: 0.25 });
	},
	burst: (c, at) => {
		noise(c, 'highpass', { from: 700, to: 5000, at, for: 0.55, level: 0.4 });
		tone(c, 'triangle', { from: 320, to: 90, at, for: 0.3, level: 0.3 });
	},
	thud: (c, at) => {
		tone(c, 'sine', { from: 150, to: 48, at, for: 0.28, level: 0.8 });
		noise(c, 'lowpass', { from: 600, at, for: 0.12, level: 0.4 });
	},
	slam: (c, at) => {
		tone(c, 'sine', { from: 130, to: 28, at, for: 1.1, level: 1 });
		noise(c, 'lowpass', { from: 1400, to: 120, at, for: 0.8, level: 0.7 });
	},
	heart: (c, at) => {
		tone(c, 'sine', { from: 72, to: 44, at, for: 0.16, level: 0.75 });
		tone(c, 'sine', { from: 60, to: 40, at: at + 0.13, for: 0.14, level: 0.5 });
	},
	tick: (c, at) => tone(c, 'square', { from: 1650, to: 1100, at, for: 0.045, level: 0.1 }),
	boom: (c, at) => {
		tone(c, 'sine', { from: 110, to: 24, at, for: 1.6, level: 1 });
		noise(c, 'lowpass', { from: 4000, to: 150, at, for: 1.4, level: 0.7 });
		for (const f of [523, 659, 784, 1047]) tone(c, 'triangle', { from: f, at: at + 0.04, for: 1.5, level: 0.13 });
	},
	bang: (c, at) => {
		noise(c, 'lowpass', { from: 2200, to: 200, at, for: 0.5, level: 0.35 });
		noise(c, 'highpass', { from: 5000, at: at + 0.1, for: 0.5, level: 0.1 });
	},
	fuse: (c, at) => noise(c, 'highpass', { from: 1500, to: 6000, at, for: 1.15, level: 0.22 }, 0.9),
	launch: (c, at) => {
		tone(c, 'sawtooth', { from: 120, to: 1900, at, for: 0.75, level: 0.18 });
		noise(c, 'bandpass', { from: 400, to: 3500, at, for: 0.75, level: 0.45 });
	},
	sparkle: (c, at) => {
		for (let i = 0; i < 4; i++) tone(c, 'sine', { from: 1500 + Math.random() * 1900, at: at + i * 0.06, for: 0.22, level: 0.11 });
	},
	womp: (c, at) => {
		tone(c, 'sawtooth', { from: 233, to: 196, at, for: 0.24, level: 0.17 });
		tone(c, 'sawtooth', { from: 185, to: 110, at: at + 0.26, for: 0.45, level: 0.2 });
	},
	wind: (c, at) => noise(c, 'bandpass', { from: 350, to: 900, at, for: 1.6, level: 0.4 }, 0.7),
	fanfare: (c, at) => {
		[523, 659, 784, 1047].forEach((f, i) => tone(c, 'triangle', { from: f, at: at + i * 0.09, for: i === 3 ? 0.9 : 0.28, level: 0.25 }));
		for (let i = 0; i < 6; i++) tone(c, 'sine', { from: 2100 + i * 260, at: at + 0.36 + i * 0.05, for: 0.3, level: 0.06 });
	},
};

export function play(sound: Sound, delay = 0): void {
	const c = context();
	if (c) RECIPES[sound](c, c.currentTime + 0.02 + delay);
}

export function schedule(cues: Cue[]): void {
	for (const c of cues) play(c.sound, c.at);
}

/** Cuts off everything scheduled, e.g. when a show is skipped. */
export function hush(): void {
	bus?.disconnect();
	bus = null;
}

function tune() {
	if (!on) {
		band?.stop();
		band = null;
		return;
	}
	const c = context();
	if (c) band ??= startMusic(c, ducked);
}

/** Turns the music down (or back up) around a show. */
export function duck(value: boolean): void {
	ducked = value;
	band?.duck(value);
}

/** Call from any click or key press: browsers only allow sound after one. */
export function unlock(): void {
	context();
	tune();
}

export const soundOn = () => on;

export function setSound(value: boolean): void {
	on = value;
	try {
		localStorage.setItem(KEY, value ? 'on' : 'off');
	} catch {
		/* the choice just isn't remembered */
	}
	if (!value) hush();
	tune();
}
