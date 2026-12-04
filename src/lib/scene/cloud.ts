/** Objects are clouds of 3D points: position, facing, colour, glow and a surface id. */

export type Cloud = {
	count: number;
	pos: Float32Array;
	nor: Float32Array;
	rgb: Int32Array;
	/** Minimum brightness, for things that shine by themselves. */
	glow: Float32Array;
	id: Uint16Array;
};

export function createCloud() {
	const pos: number[] = [];
	const nor: number[] = [];
	const rgb: number[] = [];
	const glow: number[] = [];
	const id: number[] = [];
	return {
		add(x: number, y: number, z: number, nx: number, ny: number, nz: number, color: number, surface: number, shine = 0) {
			pos.push(x, y, z);
			const l = Math.hypot(nx, ny, nz) || 1;
			nor.push(nx / l, ny / l, nz / l);
			rgb.push(color);
			glow.push(shine);
			id.push(surface);
		},
		done(): Cloud {
			return {
				count: id.length,
				pos: Float32Array.from(pos),
				nor: Float32Array.from(nor),
				rgb: Int32Array.from(rgb),
				glow: Float32Array.from(glow),
				id: Uint16Array.from(id),
			};
		},
	};
}

export type CloudBuilder = ReturnType<typeof createCloud>;

export function scaleRgb(rgb: number, f: number): number {
	const c = (s: number) => Math.max(0, Math.min(255, Math.round(((rgb >> s) & 255) * f)));
	return (c(16) << 16) | (c(8) << 8) | c(0);
}

export function mixRgb(a: number, b: number, t: number): number {
	const c = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
	return (c(16) << 16) | (c(8) << 8) | c(0);
}

/** Small seeded generator, so the scene looks the same on every load. */
export function mulberry32(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
