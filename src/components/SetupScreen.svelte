<script lang="ts">
	import { MAX_NAMES, namesError, parseNames } from '../lib/names';
	import Stage from './Stage.svelte';

	type Props = {
		draft: string;
		ondraft: (text: string) => void;
		onstart: (names: string[]) => void;
	};

	let { draft, ondraft, onstart }: Props = $props();

	const names = $derived(parseNames(draft));
	const error = $derived(namesError(names));

	function submit(e: SubmitEvent) {
		e.preventDefault();
		if (!error) onstart(names);
	}
</script>

<div class="setup">
	<form onsubmit={submit}>
		<h1>Who is exchanging gifts?</h1>
		<p class="hint">One name per line, or separate them with commas.</p>

		<textarea
			rows="12"
			spellcheck="false"
			aria-label="Participant names"
			aria-describedby="status"
			placeholder={'Ana\nBen\nCara'}
			value={draft}
			oninput={(e) => ondraft(e.currentTarget.value)}
		></textarea>

		<p id="status" class="status" role="status">
			{names.length} {names.length === 1 ? 'person' : 'people'} · {names.length} {names.length === 1 ? 'gift' : 'gifts'} under the tree
			{#if error && names.length > 0}
				<span class="error">{error}</span>
			{/if}
		</p>

		<button class="primary" type="submit" disabled={!!error}>Start the draw</button>
	</form>

	<div class="scene">
		<Stage count={Math.min(names.length, MAX_NAMES)} />
	</div>
</div>

<style>
	.setup {
		display: grid;
		grid-template-columns: minmax(18rem, 26rem) 1fr;
		height: 100%;
		min-height: 34rem;
	}

	form {
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 0.75rem;
		padding: 0 1.25rem 2rem;
	}

	h1 {
		font-size: 2rem;
		line-height: 1.2;
	}

	.hint {
		color: var(--moon-soft);
		margin: 0;
	}

	textarea {
		width: 100%;
		resize: vertical;
		background: var(--night-2);
		border: 2px solid var(--line);
		padding: 0.75rem 1rem;
	}

	.status {
		margin: 0;
		color: var(--moon-soft);
	}

	.error {
		display: block;
		color: var(--accent);
	}

	button {
		align-self: flex-start;
	}

	.scene {
		min-width: 0;
		min-height: 0;
	}

	@media (max-width: 50rem) {
		.setup {
			grid-template-columns: 1fr;
			grid-template-rows: 20rem auto;
			height: auto;
		}

		.scene {
			order: -1;
		}
	}
</style>
