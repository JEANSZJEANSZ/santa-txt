<!-- The live ASCII night. Fills its parent; tap a gift to pick it. -->
<script lang="ts">
	import { makeNameArt } from '../lib/scene/nameArt';
	import { openingAt, rollName } from '../lib/scene/opening';
	import { createPainter } from '../lib/scene/paint';
	import { createFrame, fitCamera, giftAt, type Camera, type Frame } from '../lib/scene/render';
	import type { NameArt } from '../lib/scene/reveal';
	import { ribbonProgress, ringPoint } from '../lib/scene/ring';
	import { renderWorld, SWAY, type View } from '../lib/scene/stage';
	import { buildWorld } from '../lib/scene/world';
	import { RIBBON_AT, RIBBON_END, type Show } from '../lib/shows';

	type Props = {
		/** Participants: one gift each. */
		count: number;
		/** Boxes already taken from the snow. */
		opened?: number[];
		onpick?: (box: number) => void;
		/** The set piece being played, if any. */
		show?: Show | null;
		/** A tap while a set piece is playing. */
		onadvance?: () => void;
		/** Everyone round the tree in giving order; `live` while the ribbon is still running. */
		ring?: { names: string[]; live: boolean } | null;
	};

	let { count, opened = [], onpick, show = null, onadvance, ring = null }: Props = $props();

	/** The scene draws back this much to leave room for the names round it. */
	const RING_ZOOM = 0.7;

	let box: HTMLDivElement;
	let canvas: HTMLCanvasElement;
	let width = $state(0);
	let height = $state(0);
	let hovering = $state(false);
	let size = $state({ w: 0, h: 0 });

	const world = $derived(buildWorld(count));

	let frame: Frame | null = null;
	/** Pointer position in cells, or null when it is elsewhere. */
	let pointer: { col: number; row: number } | null = null;

	$effect(() => {
		const watch = new ResizeObserver(([entry]) => {
			width = Math.floor(entry.contentRect.width);
			height = Math.floor(entry.contentRect.height);
		});
		watch.observe(box);
		return () => watch.disconnect();
	});

	function zoomed(cam: Camera, cols: number, rows: number, k: number): Camera {
		return { ...cam, scale: cam.scale * k, ox: cols / 2 + (cam.ox - cols / 2) * k, oy: rows / 2 + (cam.oy - rows / 2) * k };
	}

	$effect(() => {
		if (width < 40 || height < 40) return;
		const scene = world;
		const taken = opened;
		const showing = show;
		const circle = ring;
		// Cap the backing store so a frame stays cheap on large projector screens.
		const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2.4e6 / (width * height)));
		const cssCell = Math.max(4.2, Math.min(6, width / 270));
		const cw = Math.max(4, Math.round(cssCell * dpr));
		const ch = Math.round(cw / 0.57);
		const cols = Math.floor((width * dpr) / cw);
		const rows = Math.floor((height * dpr) / ch);
		const current = createFrame(cols, rows);
		const fitted = fitCamera(scene.bounds, cols, rows, cw / ch, SWAY);
		const camera = circle ? zoomed(fitted, cols, rows, RING_ZOOM) : fitted;
		frame = current;
		size = { w: (cols * cw) / dpr, h: (rows * ch) / dpr };
		canvas.style.width = `${(cols * cw) / dpr}px`;
		canvas.style.height = `${(rows * ch) / dpr}px`;

		let paint = createPainter(canvas, cw, ch, cols, rows);
		const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
		let raf = 0;
		let last = 0;
		let alive = true;

		const arts = new Map<string, NameArt>();
		function artFor(name: string) {
			let art = arts.get(name);
			if (!art) arts.set(name, (art = makeNameArt(name, cols, rows, cw / ch)));
			return art;
		}

		/** What the set piece looks like right now. It runs on real time, even when the night is held still. */
		function playing(ms: number): Pick<View, 'reveal' | 'opening'> {
			if (!showing) return {};
			const t = Math.max(0, (ms - showing.start) / 1000);
			if (showing.kind === 'gift') {
				const art = artFor(showing.name);
				const { box, style, seed } = showing;
				return { reveal: { box, style, seed, t, art } };
			}
			const now = openingAt(t);
			const name = now.flare >= 0 ? showing.name : now.step >= 0 ? rollName(showing.names, showing.name, now.step, showing.seed) : null;
			return { opening: { t, art: name ? artFor(name) : undefined } };
		}

		function draw(ms: number) {
			const time = still ? 0 : ms / 1000;
			const over = !showing && onpick && pointer ? giftAt(current, pointer.col, pointer.row) : -1;
			hovering = over >= 0 || !!showing;
			const links = circle
				? { count: circle.names.length, progress: circle.live && showing ? ribbonProgress((ms - showing.start) / 1000) : 1 }
				: undefined;
			renderWorld(current, camera, scene, { yaw: Math.sin(time * 0.22) * SWAY, time, opened: taken, hover: over, ring: links, ...playing(ms) });
			paint(current);
		}

		function loop(ms: number) {
			if (!alive) return;
			raf = requestAnimationFrame(loop);
			// About 30 frames a second is plenty for snow.
			if (ms - last < 32) return;
			last = ms;
			draw(ms);
		}

		draw(performance.now());
		raf = requestAnimationFrame(loop);
		// Glyph masks made before the font arrived would be in the fallback face.
		document.fonts.load('600 12px "IBM Plex Mono"').then(() => {
			if (!alive) return;
			paint = createPainter(canvas, cw, ch, cols, rows);
			draw(performance.now());
		});

		return () => {
			alive = false;
			cancelAnimationFrame(raf);
		};
	});

	function cellAt(e: PointerEvent | MouseEvent) {
		if (!frame) return null;
		const rect = canvas.getBoundingClientRect();
		return { col: ((e.clientX - rect.left) / rect.width) * frame.cols, row: ((e.clientY - rect.top) / rect.height) * frame.rows };
	}

	function click(e: MouseEvent) {
		if (show) return onadvance?.();
		const at = cellAt(e);
		if (!at || !frame) return;
		const hit = giftAt(frame, at.col, at.row);
		if (hit >= 0 && !opened.includes(hit)) onpick?.(hit);
	}

	/** Where a name stands. In a tight circle every other one steps inward, so neighbours don't collide. */
	function place(i: number, n: number) {
		const at = ringPoint(i, n);
		const tight = n > 32 || (size.w < 600 && n > 12);
		const k = tight && i % 2 ? 0.84 : 1;
		return { x: 0.5 + (at.x - 0.5) * k, y: 0.5 + (at.y - 0.5) * k };
	}

	const lightsAt = (i: number, n: number) => RIBBON_AT + (i / n) * (RIBBON_END - RIBBON_AT);
</script>

<div class="stage" bind:this={box} role="img" aria-label={`A snowy Christmas tree with ${count - opened.length} wrapped gifts`}>
	<!-- Keyboard users pick with the "Open a gift" button beside the stage. -->
	<canvas
		bind:this={canvas}
		class:hovering
		onpointermove={(e) => (pointer = cellAt(e))}
		onpointerleave={() => (pointer = null)}
		onclick={click}
	></canvas>
	{#if ring}
		<div class="ring" class:crowd={ring.names.length > 16} class:throng={ring.names.length > 32} class:narrow={size.w < 600} style:width={`${size.w}px`} style:height={`${size.h}px`}>
			{#each ring.names as name, i (name)}
				{@const at = place(i, ring.names.length)}
				<span class:live={ring.live} style:left={`${at.x * 100}%`} style:translate={`${-at.x * 100}% -50%`} style:top={`${at.y * 100}%`} style:animation-delay={`${lightsAt(i, ring.names.length)}s`}>{name}</span>
			{/each}
		</div>
	{/if}
</div>

<style>
	.stage {
		position: relative;
		width: 100%;
		height: 100%;
		min-height: 0;
		overflow: hidden;
	}

	canvas,
	.ring {
		position: absolute;
		left: 50%;
		top: 50%;
		transform: translate(-50%, -50%);
	}

	.hovering {
		cursor: pointer;
	}

	.ring {
		pointer-events: none;
		font-size: 0.95rem;
	}

	.ring.crowd {
		font-size: 0.75rem;
	}

	.ring.narrow.crowd,
	.ring.throng {
		font-size: 0.6rem;
	}

	.ring span {
		position: absolute;
		max-width: 9em;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
		padding: 0 0.45em;
		border: 1px solid var(--gold);
		background: var(--night);
		color: var(--gold);
	}

	.ring span.live {
		animation-name: light-up;
		animation-duration: 0.45s;
		animation-fill-mode: backwards;
	}

	@keyframes light-up {
		from {
			opacity: 0;
			scale: 2;
			background: var(--gold);
		}
	}
</style>
