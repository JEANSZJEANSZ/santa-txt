/** Turns a name into big block letters by sampling real type onto the cell grid. */
import { splitLetters } from '../shows';
import type { NameArt } from './reveal';

const FACE = '900 100px "Arial Black", Arial, sans-serif';
/** Canvas pixels per cell, across; down follows from the cell shape. */
const SUB = 4;

export function makeNameArt(name: string, cols: number, rows: number, aspect: number): NameArt {
	const canvas = document.createElement('canvas');
	const pen = canvas.getContext('2d', { willReadFrequently: true })!;
	pen.font = FACE;
	const m = pen.measureText(name);
	const up = m.actualBoundingBoxAscent;
	const textW = Math.max(1, m.width);
	const textH = Math.max(1, up + m.actualBoundingBoxDescent);

	// As tall as allowed, unless the width runs out first. Cells are narrower than tall.
	const maxW = Math.floor(cols * 0.9);
	const h = Math.max(4, Math.min(Math.floor(rows * 0.3), Math.floor((maxW * aspect * textH) / textW)));
	const w = Math.min(maxW, Math.ceil((textW / textH) * (h / aspect)));
	const subY = Math.round(SUB / aspect);

	// Where each letter ends, measured on the running text so spacing matches.
	const letters = splitLetters(name);
	let run = '';
	const ends = letters.map((l) => pen.measureText((run += l)).width / textW);
	const letter = new Uint8Array(w);
	for (let x = 0; x < w; x++) {
		const found = ends.findIndex((end) => (x + 0.5) / w <= end);
		letter[x] = found < 0 ? letters.length - 1 : found;
	}

	canvas.width = w * SUB;
	canvas.height = h * subY;
	pen.font = FACE;
	pen.fillStyle = '#fff';
	pen.scale(canvas.width / textW, canvas.height / textH);
	pen.fillText(name, 0, up);
	const px = pen.getImageData(0, 0, canvas.width, canvas.height).data;

	const mask = new Uint8Array(w * h);
	for (let y = 0; y < h; y++) {
		for (let x = 0; x < w; x++) {
			let sum = 0;
			for (let sy = 0; sy < subY; sy++) for (let sx = 0; sx < SUB; sx++) sum += px[((y * subY + sy) * canvas.width + x * SUB + sx) * 4 + 3];
			mask[y * w + x] = sum / (SUB * subY * 255) > 0.45 ? 1 : 0;
		}
	}
	return { w, h, mask, letter, letters };
}
