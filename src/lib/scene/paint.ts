/**
 * Paints a frame to a canvas. Glyphs are rasterised once into alpha masks and
 * blitted per cell; solid surfaces also get a dim fill of their own colour.
 */
import type { Frame } from './render';

const NIGHT = 0x05060c;
const FONT = '"IBM Plex Mono", ui-monospace, monospace';

export function createPainter(canvas: HTMLCanvasElement, cw: number, ch: number, cols: number, rows: number) {
	canvas.width = cols * cw;
	canvas.height = rows * ch;
	const ctx = canvas.getContext('2d')!;
	const img = ctx.createImageData(canvas.width, canvas.height);
	const data = img.data;
	const masks = new Map<number, Uint8Array>();
	const pad = document.createElement('canvas');
	pad.width = cw;
	pad.height = ch;
	const pen = pad.getContext('2d', { willReadFrequently: true })!;

	function mask(code: number): Uint8Array {
		let m = masks.get(code);
		if (m) return m;
		pen.clearRect(0, 0, cw, ch);
		pen.font = `600 ${cw / 0.6}px ${FONT}`;
		pen.textAlign = 'center';
		pen.textBaseline = 'middle';
		pen.fillStyle = '#fff';
		pen.fillText(String.fromCharCode(code), cw / 2, ch / 2 + 0.5);
		const px = pen.getImageData(0, 0, cw, ch).data;
		m = new Uint8Array(cw * ch);
		for (let i = 0; i < m.length; i++) m[i] = px[i * 4 + 3];
		masks.set(code, m);
		return m;
	}

	const nr = NIGHT >> 16;
	const ng = (NIGHT >> 8) & 255;
	const nb = NIGHT & 255;

	return function paint(f: Frame): void {
		const W = canvas.width;
		for (let row = 0; row < rows; row++) {
			for (let col = 0; col < cols; col++) {
				const i = row * cols + col;
				const code = f.ch[i];
				const c = code ? f.rgb[i] : NIGHT;
				const r = c >> 16;
				const g = (c >> 8) & 255;
				const b = c & 255;
				const kind = f.solid[i];
				const solid = kind === 1 || kind === 2;
				// Snow is a smooth bright sheet with faint grain; objects are textured.
				const fill = kind === 2 ? 0.74 : 0.6;
				const lift = kind === 2 ? 0.2 : 0.28;
				// A flake in front of a surface keeps that surface behind it.
				const base = kind === 3 ? f.under[i] : c;
				const k = kind === 0 ? 0 : fill;
				const br = nr + ((base >> 16) - nr) * k;
				const bg = ng + (((base >> 8) & 255) - ng) * k;
				const bb = nb + ((base & 255) - nb) * k;
				const fr = solid ? r + (255 - r) * lift : r;
				const fg = solid ? g + (255 - g) * lift : g;
				const fb = solid ? b + (255 - b) * lift : b;
				const m = code ? mask(code) : null;
				for (let y = 0; y < ch; y++) {
					let o = ((row * ch + y) * W + col * cw) * 4;
					for (let x = 0; x < cw; x++, o += 4) {
						const a = m ? m[y * cw + x] / 255 : 0;
						data[o] = br + (fr - br) * a;
						data[o + 1] = bg + (fg - bg) * a;
						data[o + 2] = bb + (fb - bb) * a;
						data[o + 3] = 255;
					}
				}
			}
		}
		ctx.putImageData(img, 0, 0);
	};
}
