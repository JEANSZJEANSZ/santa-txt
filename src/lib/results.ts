import type { Pair } from './draw';

export function resultsText(pairs: Pair[]): string {
	return ['Secret Santa — who gives to whom', ...pairs.map((p, i) => `${i + 1}. ${p.giver} → ${p.receiver}`)].join('\n');
}

/** Copies text, falling back for pages served without clipboard access (plain http). */
export async function copyText(text: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		const area = document.createElement('textarea');
		area.value = text;
		document.body.append(area);
		area.select();
		const ok = document.execCommand('copy');
		area.remove();
		return ok;
	}
}
