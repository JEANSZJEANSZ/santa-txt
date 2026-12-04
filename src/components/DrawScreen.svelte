<script lang="ts">
	import { untrack } from 'svelte';
	import { currentPicker, giftsLeft, pairs, randomIndex, undoPick, type Session } from '../lib/draw';
	import { copyText, resultsText } from '../lib/results';
	import { nextStyle, showLength, type GiftStyle, type Show } from '../lib/shows';
	import { cuesFor } from '../lib/sound/cues';
	import * as sfx from '../lib/sound/sfx';
	import Stage from './Stage.svelte';

	type Props = {
		session: Session;
		/** True when the draw has only just been started: the star picks who goes first. */
		opening?: boolean;
		onpick: (box: number) => void;
		onundo: () => void;
		onreset: () => void;
	};

	let { session, opening = false, onpick, onundo, onreset }: Props = $props();

	/** The set piece playing. The draw is already saved; this is only the show. */
	let show = $state.raw<Show | null>(null);
	/** True once the name can be read, so the text may say it too. */
	let settled = $state(false);
	let copied = $state<'' | 'yes' | 'no'>('');

	const hidden = $derived(show !== null && !settled);
	const choosing = $derived(hidden && show?.kind === 'opening');
	const style = $derived(show?.kind === 'gift' ? show.style : null);
	/** What the words on screen may admit to: not the new name until it is out. */
	const shown = $derived(hidden && show?.kind === 'gift' ? undoPick(session) : session);
	const picker = $derived(currentPicker(shown));
	const done = $derived(pairs(shown));
	const last = $derived(done.at(-1));
	const left = $derived(giftsLeft(shown));
	const finished = $derived(!picker && !show);
	/** The names round the tree: for the closing gift, and for good once it is over. */
	const ring = $derived(style === 'circle' || finished ? { names: session.chain, live: style === 'circle' && !settled } : null);

	/** Guards against double clicks and bouncing keys. */
	let lastTap = -Infinity;
	let lastStyle: GiftStyle | null = null;
	let timer: ReturnType<typeof setTimeout> | undefined;

	$effect(() => () => {
		clearTimeout(timer);
		sfx.hush();
		sfx.duck(false);
	});

	function tooSoon() {
		const now = performance.now();
		if (now - lastTap < 600) return true;
		lastTap = now;
		return false;
	}

	const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

	function play(next: Show) {
		const length = showLength(next) * 1000;
		const still = calm();
		clearTimeout(timer);
		sfx.hush();
		show = still ? { ...next, start: next.start - length } : next;
		settled = still;
		sfx.duck(!still);
		if (still) {
			sfx.play('fanfare');
			return;
		}
		sfx.schedule(cuesFor(next));
		timer = setTimeout(() => settle(), length);
	}

	/** The name is out. `early` cuts off whatever was still going to sound. */
	function settle(early = false) {
		if (settled) return;
		clearTimeout(timer);
		settled = true;
		// So a tap already on its way doesn't put the name straight back.
		lastTap = performance.now();
		if (early) sfx.hush();
		sfx.duck(false);
		sfx.play('fanfare');
	}

	// Only on a fresh start: a refresh or an undo goes straight to the tree.
	untrack(() => {
		const first = currentPicker(session);
		if (opening && first && session.boxes.length === 0 && !calm()) {
			play({ kind: 'opening', names: session.names, name: first, seed: Math.random(), start: performance.now() });
		}
	});

	function pick(box: number) {
		if (show || !currentPicker(session) || tooSoon()) return;
		onpick(box);
		const next = nextStyle(lastStyle, session.closed);
		lastStyle = next;
		play({ kind: 'gift', style: next, box, name: pairs(session).at(-1)!.receiver, seed: Math.random(), start: performance.now() });
	}

	/** For keyboard and remote-clicker use: any unopened box. */
	function pickAny() {
		const closed = session.names.map((_, i) => i).filter((i) => !session.boxes.includes(i));
		if (closed.length) pick(closed[randomIndex(closed.length)]);
	}

	/** Skips to the name, or puts the gift away once it has been read. */
	function advance() {
		if (!show || tooSoon()) return;
		if (settled) {
			show = null;
			return;
		}
		show = { ...show, start: performance.now() - showLength(show) * 1000 };
		settle(true);
	}

	function keydown(e: KeyboardEvent) {
		if (e.key !== ' ' && e.key !== 'Enter') return;
		// Focused controls already answer these keys themselves.
		if (e.target instanceof Element && e.target.closest('button, summary, input, textarea, a')) return;
		e.preventDefault();
		if (e.repeat) return;
		if (show) advance();
		else pickAny();
	}

	function undo() {
		const pair = pairs(session).at(-1);
		if (pair && confirm(`Undo “${pair.giver} → ${pair.receiver}”? The gift goes back under the tree.`)) {
			copied = '';
			onundo();
		}
	}

	function reset() {
		if (!currentPicker(session) || confirm('Throw away this draw and go back to the names?')) onreset();
	}

	async function copy() {
		copied = (await copyText(resultsText(pairs(session)))) ? 'yes' : 'no';
	}

	const headline = $derived.by(() => {
		if (choosing) return 'The star is choosing…';
		if (hidden) {
			if (style === 'circle') return 'The last gift…';
			if (style === 'rocket') return `${picker}’s gift is acting strangely…`;
			return `${picker} is opening a gift…`;
		}
		if (picker) return last ? `${picker}, you’re up!` : `${picker} goes first!`;
		return 'The circle is closed. Merry Christmas!';
	});

	const hint = $derived.by(() => {
		if (hidden) {
			if (style === 'circle') return 'Everyone knows where this one goes. Watch the circle close.';
			return 'Press Space or the button to skip.';
		}
		if (!picker) return '';
		return show ? 'Press Space or tap when you’re ready.' : `Tap any gift under the tree, or press Space. ${left} left.`;
	});

	const nextLabel = $derived(!settled ? 'Skip' : !picker ? 'See the whole circle' : `${show?.kind === 'opening' ? 'Start' : 'Next'}: ${picker}`);
</script>

<svelte:window onkeydown={keydown} />

<div class="draw" class:finished>
	<section aria-live="polite">
		<p class="reveal">
			{#if last && !hidden}<span>{last.giver}</span> gives to <strong>{last.receiver}</strong>{/if}
		</p>
		<h1 class:choosing={choosing}>{headline}</h1>
		{#if hint}<p class="hint">{hint}</p>{/if}
	</section>

	<div class="body">
		<div class="scene">
			<Stage count={session.names.length} opened={session.boxes} onpick={currentPicker(session) ? pick : undefined} {show} {ring} onadvance={advance} />
		</div>
		{#if finished}
			<div class="results">
				<h2>Who gives to whom</h2>
				<ol>
					{#each done as p (p.giver)}
						<li>{p.giver} → {p.receiver}</li>
					{/each}
				</ol>
			</div>
		{/if}
	</div>

	<footer>
		<!-- One button for every job, so keyboard focus stays put from pick to pick. -->
		<button class="primary" onclick={() => (show ? advance() : finished ? copy() : pickAny())}>
			{show ? nextLabel : !finished ? 'Open a gift' : copied === 'yes' ? 'Copied!' : copied === 'no' ? 'Couldn’t copy' : 'Copy results'}
		</button>
		{#if !show}
			{#if done.length > 0}
				<button onclick={undo}>Undo last pick</button>
			{/if}
			<button onclick={reset}>New draw</button>
		{/if}
		{#if picker && done.length > 0}
			<details>
				<summary>Opened so far ({done.length})</summary>
				<ol>
					{#each done as p (p.giver)}
						<li>{p.giver} → {p.receiver}</li>
					{/each}
				</ol>
			</details>
		{/if}
	</footer>
</div>

<style>
	.draw {
		display: flex;
		flex-direction: column;
		height: 100%;
		min-height: 34rem;
	}

	section {
		text-align: center;
		padding: 0 1rem;
	}

	.reveal {
		font-size: clamp(1rem, 2vw, 1.3rem);
		margin: 0;
		min-height: 2.4rem;
	}

	.reveal strong {
		color: var(--gold);
		font-size: 1.35em;
		overflow-wrap: anywhere;
	}

	h1 {
		font-size: clamp(1.7rem, 4.5vw, 3rem);
		line-height: 1.15;
		overflow-wrap: anywhere;
	}

	.hint {
		color: var(--moon-soft);
		margin: 0.25rem 0 0;
	}

	.choosing {
		color: var(--gold);
		animation: breathe 1.1s ease-in-out infinite alternate;
	}

	@keyframes breathe {
		from {
			opacity: 0.55;
		}
	}

	.body {
		flex: 1;
		min-height: 0;
		display: flex;
	}

	.scene {
		flex: 1;
		min-width: 0;
		min-height: 16rem;
	}

	.results {
		width: 22rem;
		overflow: auto;
		padding: 0.5rem 1.25rem 0.5rem 0;
	}

	h2 {
		font-size: 1.4rem;
	}

	footer {
		position: relative;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.9rem;
		padding: 0.75rem 1rem 1rem;
	}

	details {
		color: var(--moon-soft);
	}

	summary {
		cursor: pointer;
	}

	details ol {
		position: absolute;
		z-index: 1;
		left: 50%;
		bottom: 100%;
		transform: translateX(-50%);
		width: min(92vw, 22rem);
		max-height: 50svh;
		overflow: auto;
		margin: 0;
		padding: 0.75rem 1rem 0.75rem 3rem;
		background: var(--night-2);
		border: 2px solid var(--line);
	}

	@media (max-width: 50rem) {
		.finished .body {
			flex-direction: column;
		}

		.finished .scene {
			flex: none;
			height: 24rem;
		}

		.finished {
			height: auto;
		}

		.results {
			width: auto;
			padding: 0 1.25rem;
		}
	}
</style>
