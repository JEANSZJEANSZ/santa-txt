/** What every gift show provides to the stage. */
import type { Camera, Frame, Item } from './render';
import type { NameArt } from './reveal';
import type { World } from './world';

export type Act = {
	box: number;
	/** Seconds into the show. */
	t: number;
	seed: number;
	art?: NameArt;
};

export type GiftShow = {
	/** How far into the spotlight the scene is, 0–1: dims the night, settles the camera. */
	fly(t: number): number;
	shake?(t: number, act: Act): [dx: number, dy: number];
	items(f: Frame, cam: Camera, world: World, act: Act, yaw: number): Item[];
	sky(f: Frame, world: World, act: Act): void;
};
