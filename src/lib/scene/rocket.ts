/** Show 2: the gift takes off, a silence, a bang, and the sparks gather into the name. */
import { ROCKET_BOOM_AT, ROCKET_GATHER_AT, ROCKET_GONE_AT, ROCKET_LAUNCH_AT } from '../shows';
import { mixRgb, mulberry32, scaleRgb } from './cloud';
import type { GiftShow } from './giftShow';
import { speck, unproject, type Frame } from './render';
import { artOrigin, boxItems, clamp01, clearCell, ease, FLY, GOLD, moved, putCell, spotlight } from './reveal';

const TAU = Math.PI * 2;
const GATHER = 0.9;

const lift = (t: number) => clamp01((t - ROCKET_LAUNCH_AT) / (ROCKET_GONE_AT - ROCKET_LAUNCH_AT)) ** 2;

function flame(f: Frame, col: number, row: number, power: number, t: number) {
	const rand = mulberry32(Math.floor(t * 24));
	for (let i = 0; i < 220 * power; i++) {
		const down = rand() ** 1.4 * f.rows * 0.32 * power;
		const side = (rand() - 0.5) * (5 + down * 0.9);
		const hot = 1 - down / (f.rows * 0.34);
		speck(f, col + side, row + down, 80, hot > 0.7 ? '@' : hot > 0.45 ? '*' : '\'', mixRgb(0xd9341f, 0xfff0a0, clamp01(hot)));
	}
}

export const rocket: GiftShow = {
	fly: (t) => ease(t / FLY),

	shake(t) {
		const rumble = t > FLY && t < ROCKET_GONE_AT ? clamp01((t - FLY) / 1.4) * 1.3 : 0;
		const bang = t >= ROCKET_BOOM_AT && t < ROCKET_BOOM_AT + 0.6 ? Math.exp(-7 * (t - ROCKET_BOOM_AT)) * 5 : 0;
		return [Math.sin(t * 91) * (rumble + bang), Math.cos(t * 77) * (rumble * 0.5 + bang)];
	},

	items(f, cam, world, { box, t }, yaw) {
		if (t >= ROCKET_GONE_AT) return [];
		const building = clamp01((t - FLY) / (ROCKET_LAUNCH_AT - FLY));
		const shaking = t > FLY && t < ROCKET_LAUNCH_AT ? Math.sin(t * 46) * 0.12 * building : 0;
		const spot = spotlight(f, cam, world, box, yaw, ease(t / FLY), shaking);
		const away = lift(t) * (unproject(0, 0, spot.pose.at.z, cam).y - spot.pose.at.y + spot.reach * 1.6);
		spot.pose = moved(spot.pose, 0, away);
		return boxItems(spot, 0, 0);
	},

	sky(f, world, { t, art }) {
		const cx = f.cols / 2;
		if (t > FLY + 0.15 && t < ROCKET_GONE_AT + 0.25) {
			const power = t < ROCKET_LAUNCH_AT ? clamp01((t - FLY) / (ROCKET_LAUNCH_AT - FLY)) * 0.55 : 1;
			flame(f, cx, f.rows * 0.72 - lift(t) * f.rows * 1.2, power, t);
		}
		if (t < ROCKET_BOOM_AT) return;

		const since = t - ROCKET_BOOM_AT;
		const burstRow = f.rows * 0.36;
		const wide = 1.9;
		// Loose sparks that burn out.
		const rand = mulberry32(404);
		for (let i = 0; i < 420; i++) {
			const a = rand() * TAU;
			const speed = 0.25 + rand();
			const life = 0.8 + rand() * 1.8;
			if (since > life) continue;
			const out = ((1 - Math.exp(-2.4 * since)) / 2.4) * speed * f.rows * 1.5;
			const color = [0xff6a4a, 0xffd76a, 0x7dd8ff, 0xff9ad8][i % 4];
			speck(f, cx + Math.cos(a) * out * wide, burstRow + Math.sin(a) * out + since * since * f.rows * 0.06, 90, since < 0.5 ? '*' : since < 1.2 ? '+' : '.', scaleRgb(color, 1.2 - (since / life) * 0.6));
		}
		if (!art) return;

		// One spark for every cell of the name: scattered, then called home.
		const { left, top } = artOrigin(art, f.cols, f.rows);
		const each = mulberry32(77);
		const homing: { col: number; row: number; x: number; y: number; k: number }[] = [];
		for (let y = 0; y < art.h; y++) {
			for (let x = 0; x < art.w; x++) {
				if (!art.mask[y * art.w + x]) continue;
				const a = each() * TAU;
				const speed = 0.2 + each() * 0.85;
				const out = ((1 - Math.exp(-2.4 * since)) / 2.4) * speed * f.rows * 1.45;
				const sway = Math.sin(since * 3 + a * 5) * 1.5;
				const col = cx + Math.cos(a) * out * wide + sway;
				const row = burstRow + Math.sin(a) * out + since * 1.6;
				const k = ease((t - ROCKET_GATHER_AT - each() * 0.95) / GATHER);
				homing.push({ col: col + (left + x - col) * k, row: row + (top + y - row) * k, x, y, k });
			}
		}
		for (const p of homing) {
			if (p.k < 0.9) continue;
			for (let dy = -1; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) clearCell(f, left + p.x + dx, top + p.y + dy);
		}
		for (const p of homing) {
			const tone = GOLD[p.y < art.h / 2 ? 0 : 1];
			if (p.k >= 1) putCell(f, left + p.x, top + p.y, '@', tone, 1);
			else speck(f, p.col, p.row, 95, p.k > 0.5 ? '*' : '+', mixRgb(0x9fd0ff, tone, p.k));
		}
	},
};
