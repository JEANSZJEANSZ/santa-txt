<script lang="ts">
	import DrawScreen from './components/DrawScreen.svelte';
	import SetupScreen from './components/SetupScreen.svelte';
	import { drawGift, startSession, undoPick } from './lib/draw';
	import * as sfx from './lib/sound/sfx';
	import { load, save } from './lib/storage';

	let saved = $state.raw(load());
	/** Set by pressing Start, not by reloading: only then does the opening play. */
	let fresh = $state(false);
	let sound = $state(sfx.soundOn());

	$effect(() => save(saved));

	function toggleSound(e: MouseEvent) {
		sound = !sound;
		sfx.setSound(sound);
		// After a mouse click, leave Space free to open gifts.
		if (e.detail > 0) (e.currentTarget as HTMLElement).blur();
	}
</script>

<!-- Browsers keep a page silent until it has been touched. -->
<svelte:window onpointerdowncapture={sfx.unlock} onkeydowncapture={sfx.unlock} />

<header>
	<span class="brand">santa<em>.txt</em></span>
	<button class="sound" aria-pressed={sound} onclick={toggleSound}>Sound: {sound ? 'on' : 'off'}</button>
</header>

<main>
	{#if saved.session}
		<DrawScreen
			session={saved.session}
			opening={fresh}
			onpick={(box) => saved.session && (saved = { ...saved, session: drawGift(saved.session, undefined, box) })}
			onundo={() => saved.session && (saved = { ...saved, session: undoPick(saved.session) })}
			onreset={() => (saved = { ...saved, session: null })}
		/>
	{:else}
		<SetupScreen
			draft={saved.draft}
			ondraft={(draft) => (saved = { ...saved, draft })}
			onstart={(names) => {
				fresh = true;
				saved = { ...saved, session: startSession(names) };
			}}
		/>
	{/if}
</main>

<style>
	:global(#app) {
		display: flex;
		flex-direction: column;
		height: 100svh;
	}

	header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 1rem;
		padding: 0.6rem 1.25rem 0.25rem;
	}

	.brand {
		font-family: var(--serif);
		font-size: 1.6rem;
	}

	.brand em {
		color: var(--accent);
	}

	.sound {
		font-size: 0.8rem;
		padding: 0.25rem 0.7rem;
		color: var(--moon-soft);
	}

	main {
		flex: 1;
		min-height: 0;
	}
</style>
