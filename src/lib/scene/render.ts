/**
 * Point clouds → a grid of shaded ASCII cells. A slimmed-down version of the
 * bloom.txt renderer: project with perspective, average the nearest surface in
 * each cell, light from the upper left, then pick a glyph by brightness.
 */
import type { Cloud } from './cloud';

/** Surface ids from here up are gifts: GIFT_ID + slot index. */
export const GIFT_ID = 1000;

export const RAMP = '.:-=+*#%@';
export const GROUND_ID = 1;
/** Snow is speckled: a flat ramp glyph repeated across it reads as stripes. */
const SNOW = '.  .:  . *.  :.  ';

const CAM_Z = 11;
const FOCAL = 10;
/** Camera tilt: looking slightly down onto the snow. */
const PITCH = 0.43;
const PIVOT_Y = 1.1;
const COS_P = Math.cos(PITCH);
const SIN_P = Math.sin(PITCH);
/** Depth band treated as one surface when resolving a cell. */
const SURF_EPS = 0.025;

export type Camera = { scale: number; ox: number; oy: number; aspect: number };

export type Frame = {
	cols: number;
	rows: number;
	/** Char code per cell, 0 when empty. */
	ch: Uint16Array;
	rgb: Int32Array;
	/** 1 solid surface, 2 snow on the ground, 3 speck over a surface, 0 speck in the sky. */
	solid: Uint8Array;
	/** For specks over a surface: the colour of that surface. */
	under: Int32Array;
	id: Uint16Array;
	z: Float32Array;
	/** Scratch sums for the resolve pass. */
	lum: Float32Array;
	smooth: Float32Array;
	r: Float32Array;
	g: Float32Array;
	b: Float32Array;
	n: Uint16Array;
};

export function createFrame(cols: number, rows: number): Frame {
	const N = cols * rows;
	return {
		cols,
		rows,
		ch: new Uint16Array(N),
		rgb: new Int32Array(N),
		solid: new Uint8Array(N),
		under: new Int32Array(N),
		id: new Uint16Array(N),
		z: new Float32Array(N),
		lum: new Float32Array(N),
		smooth: new Float32Array(N),
		r: new Float32Array(N),
		g: new Float32Array(N),
		b: new Float32Array(N),
		n: new Uint16Array(N),
	};
}

export type P3 = { x: number; y: number; z: number };

function view(x: number, y: number, z: number, cos: number, sin: number) {
	const vx = x * cos + z * sin;
	const vz = -x * sin + z * cos;
	const dy = y - PIVOT_Y;
	return { x: vx, y: PIVOT_Y + dy * COS_P - vz * SIN_P, z: dy * SIN_P + vz * COS_P };
}

/** Where a world point sits relative to the camera, before perspective. */
export function viewOf(p: P3, yaw: number): P3 {
	return view(p.x, p.y, p.z, Math.cos(yaw), Math.sin(yaw));
}

/** Cells per world unit (horizontally) at a given depth. */
export function cellsPerUnit(depth: number, cam: Camera): number {
	return (FOCAL / (CAM_Z - depth)) * cam.scale;
}

/** The camera-relative point that lands on a screen cell at a given depth. */
export function unproject(col: number, row: number, depth: number, cam: Camera): P3 {
	const k = cellsPerUnit(depth, cam);
	return { x: (col - cam.ox) / k, y: (cam.oy - row) / (k * cam.aspect), z: depth };
}

/** Screen position (in cells) and depth of a world point. */
export function project(p: P3, yaw: number, cam: Camera) {
	const v = view(p.x, p.y, p.z, Math.cos(yaw), Math.sin(yaw));
	const persp = FOCAL / (CAM_Z - v.z);
	return { col: cam.ox + v.x * persp * cam.scale, row: cam.oy - v.y * persp * cam.scale * cam.aspect, depth: v.z };
}

/**
 * Scale and centre so `bounds` stay in the grid at every yaw within ±`sway`.
 * `aspect` is cell width divided by cell height.
 */
export function fitCamera(bounds: P3[], cols: number, rows: number, aspect: number, sway: number): Camera {
	let left = Infinity;
	let right = -Infinity;
	let down = Infinity;
	let up = -Infinity;
	for (let k = -4; k <= 4; k++) {
		const yaw = (sway * k) / 4;
		for (const p of bounds) {
			const v = view(p.x, p.y, p.z, Math.cos(yaw), Math.sin(yaw));
			const persp = FOCAL / (CAM_Z - v.z);
			left = Math.min(left, v.x * persp);
			right = Math.max(right, v.x * persp);
			down = Math.min(down, v.y * persp);
			up = Math.max(up, v.y * persp);
		}
	}
	const padX = Math.max(1, cols * 0.025);
	const padY = Math.max(1, rows * 0.035);
	const scale = Math.min((cols - padX * 2) / (right - left), (rows - padY * 2) / ((up - down) * aspect));
	return { scale, aspect, ox: cols / 2 - ((left + right) / 2) * scale, oy: rows / 2 + ((up + down) / 2) * scale * aspect };
}

const LIGHT = normalise(-0.45, 0.62, 0.66);
const HALF = normalise(LIGHT[0], LIGHT[1], LIGHT[2] + 1);

function normalise(x: number, y: number, z: number): [number, number, number] {
	const l = Math.hypot(x, y, z);
	return [x / l, y / l, z / l];
}

/** Moves a cloud freely: scaled and turned about `pivot`, which is placed at `at`. */
export type Pose = {
	pivot: P3;
	/** Camera-relative position, as from `viewOf` or `unproject`. */
	at: P3;
	scale: number;
	/** Turn around the vertical axis. */
	spin: number;
	/** Tip sideways. */
	roll: number;
};

export type Item = {
	cloud: Cloud;
	pose?: Pose;
	/** Raised off the ground, in world units. */
	lift?: number;
	/** Brightness multiplier, e.g. for the gift under the pointer. */
	boost?: number;
};

function splat(f: Frame, cam: Camera, item: Item, cos: number, sin: number) {
	const { cloud } = item;
	const { cols, rows, z: Z, id: ID } = f;
	const lift = item.lift ?? 0;
	const boost = item.boost ?? 1;
	const { pos, nor, rgb, glow, id } = cloud;
	const sx = cam.scale;
	const sy = cam.scale * cam.aspect;
	const pose = item.pose;
	const cr = Math.cos(pose?.roll ?? 0);
	const sr = Math.sin(pose?.roll ?? 0);
	const cs = Math.cos(pose?.spin ?? 0);
	const ss = Math.sin(pose?.spin ?? 0);
	for (let i = 0; i < cloud.count; i++) {
		const k = i * 3;
		let x = pos[k];
		let y = pos[k + 1] + lift;
		let z = pos[k + 2];
		let ax = nor[k];
		let ay = nor[k + 1];
		let az = nor[k + 2];
		if (pose) {
			const lx = (x - pose.pivot.x) * pose.scale;
			const ly = (y - pose.pivot.y) * pose.scale;
			const lz = (z - pose.pivot.z) * pose.scale;
			const rx = lx * cr - ly * sr;
			y = lx * sr + ly * cr;
			x = rx * cs + lz * ss;
			z = -rx * ss + lz * cs;
			const nr = ax * cr - ay * sr;
			ay = ax * sr + ay * cr;
			ax = nr * cs + az * ss;
			az = -nr * ss + az * cs;
		}
		let vx = x * cos + z * sin;
		const wz = -x * sin + z * cos;
		// A posed cloud is already centred on its pivot; the rest turn about the scene pivot.
		const dy = pose ? y : y - PIVOT_Y;
		let vy = (pose ? 0 : PIVOT_Y) + dy * COS_P - wz * SIN_P;
		let vz = dy * SIN_P + wz * COS_P;
		if (pose) {
			vx += pose.at.x;
			vy += pose.at.y;
			vz += pose.at.z;
		}
		const persp = FOCAL / (CAM_Z - vz);
		const col = Math.floor(cam.ox + vx * persp * sx);
		const row = Math.floor(cam.oy - vy * persp * sy);
		if (col < 0 || row < 0 || col >= cols || row >= rows) continue;

		const nz0 = -ax * sin + az * cos;
		let nx = ax * cos + az * sin;
		let ny = ay * COS_P - nz0 * SIN_P;
		let nz = ay * SIN_P + nz0 * COS_P;
		if (nz < 0) {
			nx = -nx;
			ny = -ny;
			nz = -nz;
		}
		const wrap = Math.max(0, (nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2] + 0.3) / 1.3);
		let spec = Math.max(0, nx * HALF[0] + ny * HALF[1] + nz * HALF[2]);
		spec *= spec;
		spec *= spec;
		spec *= spec;
		spec *= spec;
		const lum = Math.max(glow[i], 0.16 + 0.74 * wrap + 0.24 * spec) * boost;

		const c = rgb[i];
		const idx = row * cols + col;
		const s = id[i];
		const near = Z[idx];
		if (vz > near + SURF_EPS || (vz > near && ID[idx] !== s)) {
			Z[idx] = vz;
			ID[idx] = s;
			f.lum[idx] = lum;
			f.r[idx] = (c >> 16) & 255;
			f.g[idx] = (c >> 8) & 255;
			f.b[idx] = c & 255;
			f.n[idx] = 1;
		} else if (vz >= near - SURF_EPS && ID[idx] === s && f.n[idx] < 60000) {
			if (vz > near) Z[idx] = vz;
			f.lum[idx] += lum;
			f.r[idx] += (c >> 16) & 255;
			f.g[idx] += (c >> 8) & 255;
			f.b[idx] += c & 255;
			f.n[idx] += 1;
		}
	}
}

/** Fill one-cell pinholes inside a surface. */
function closeHoles(f: Frame) {
	const { cols, rows, id, z } = f;
	const holes: number[] = [];
	for (let r = 0; r < rows; r++) {
		for (let c = 1; c < cols - 1; c++) {
			const i = r * cols + c;
			if (!id[i] && id[i - 1] && id[i - 1] === id[i + 1]) holes.push(i, i - 1);
			else if (!id[i] && r > 0 && r < rows - 1 && id[i - cols] && id[i - cols] === id[i + cols]) holes.push(i, i - cols);
		}
	}
	for (let k = 0; k < holes.length; k += 2) {
		const to = holes[k];
		const from = holes[k + 1];
		id[to] = id[from];
		z[to] = z[from];
		f.lum[to] = f.lum[from];
		f.r[to] = f.r[from];
		f.g[to] = f.g[from];
		f.b[to] = f.b[from];
		f.n[to] = f.n[from];
	}
}

function resolve(f: Frame) {
	const { cols, rows, id, z, lum, smooth, n } = f;
	for (let i = 0; i < id.length; i++) if (id[i]) lum[i] /= n[i];
	// Even out the light within each surface.
	for (let r = 0; r < rows; r++) {
		for (let c = 0; c < cols; c++) {
			const i = r * cols + c;
			if (!id[i]) continue;
			let sum = lum[i] * 2;
			let weight = 2;
			for (let dr = -1; dr <= 1; dr++) {
				for (let dc = -1; dc <= 1; dc++) {
					if ((!dr && !dc) || r + dr < 0 || r + dr >= rows || c + dc < 0 || c + dc >= cols) continue;
					const j = i + dr * cols + dc;
					if (id[j] !== id[i]) continue;
					sum += lum[j];
					weight += 1;
				}
			}
			smooth[i] = sum / weight;
		}
	}
	for (let r = 0; r < rows; r++) {
		for (let c = 0; c < cols; c++) {
			const i = r * cols + c;
			if (!id[i]) continue;
			// A dark seam just behind a nearer surface keeps shapes apart.
			const behind = (j: number) => id[j] !== id[i] && id[j] !== 0 && z[j] - z[i] > 0.07;
			const seam = (c > 0 && behind(i - 1)) || (c < cols - 1 && behind(i + 1)) || (r > 0 && behind(i - cols)) || (r < rows - 1 && behind(i + cols));
			const s = smooth[i] * (seam ? 0.55 : 1);
			const q = Math.max(0.12, Math.min(1.4, 0.3 + 1.02 * s));
			const shade = (v: number) => {
				let x = (v / n[i]) * Math.pow(Math.min(1, q), 0.65);
				if (q > 1) x += (255 - x) * (q - 1) * 0.8;
				return Math.max(0, Math.min(255, Math.round(x)));
			};
			f.rgb[i] = (shade(f.r[i]) << 16) | (shade(f.g[i]) << 8) | shade(f.b[i]);
			const level = Math.max(0, Math.min(RAMP.length - 1, Math.floor((0.2 + s * 0.78) * RAMP.length)));
			if (id[i] === GROUND_ID) {
				const grain = ((c * 73856093) ^ (r * 19349663)) >>> 0;
				f.ch[i] = SNOW.charCodeAt(grain % SNOW.length);
				f.solid[i] = 2;
			} else {
				f.ch[i] = RAMP.charCodeAt(level);
				f.solid[i] = 1;
			}
		}
	}
}

export function renderClouds(f: Frame, cam: Camera, items: Item[], yaw: number): void {
	f.ch.fill(0);
	f.id.fill(0);
	f.solid.fill(0);
	f.z.fill(-Infinity);
	const cos = Math.cos(yaw);
	const sin = Math.sin(yaw);
	for (const item of items) splat(f, cam, item, cos, sin);
	closeHoles(f);
	resolve(f);
}

/** A loose glyph (snow, stars, glints), hidden when behind a surface. */
export function speck(f: Frame, col: number, row: number, depth: number, ch: string, rgb: number): void {
	const c = Math.floor(col);
	const r = Math.floor(row);
	if (c < 0 || r < 0 || c >= f.cols || r >= f.rows) return;
	const i = r * f.cols + c;
	if (depth < f.z[i]) return;
	f.z[i] = depth;
	f.ch[i] = ch.charCodeAt(0);
	if (f.solid[i] === 1 || f.solid[i] === 2) {
		f.under[i] = f.rgb[i];
		f.solid[i] = 3;
	}
	f.rgb[i] = rgb;
	f.id[i] = 0;
}

/** Which gift is under a cell (looking one cell around it), or -1. */
export function giftAt(f: Frame, col: number, row: number): number {
	let best = -1;
	let bestScore = Infinity;
	const c0 = Math.floor(col);
	const r0 = Math.floor(row);
	for (let dr = -1; dr <= 1; dr++) {
		for (let dc = -1; dc <= 1; dc++) {
			const c = c0 + dc;
			const r = r0 + dr;
			if (c < 0 || r < 0 || c >= f.cols || r >= f.rows) continue;
			const id = f.id[r * f.cols + c];
			const score = Math.abs(dr) * 2 + Math.abs(dc);
			if (id >= GIFT_ID && score < bestScore) {
				best = id - GIFT_ID;
				bestScore = score;
			}
		}
	}
	return best;
}
