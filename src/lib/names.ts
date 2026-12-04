export const MIN_NAMES = 3;
export const MAX_NAMES = 60;
export const MAX_NAME_LENGTH = 24;

/** One name per line (commas work too). */
export function parseNames(text: string): string[] {
	return text
		.split(/[\n,]/)
		.map((n) => n.trim().replace(/\s+/g, ' '))
		.filter(Boolean);
}

/** Why this list can't start a draw, or null when it can. */
export function namesError(names: string[]): string | null {
	const seen = new Set<string>();
	for (const name of names) {
		if (name.length > MAX_NAME_LENGTH) return `“${name}” is too long (${MAX_NAME_LENGTH} characters max).`;
		const key = name.toLowerCase();
		if (seen.has(key)) return `“${name}” is listed twice. Add a last initial to tell them apart.`;
		seen.add(key);
	}
	if (names.length < MIN_NAMES) return `Add at least ${MIN_NAMES} names.`;
	if (names.length > MAX_NAMES) return `That is too many people (${MAX_NAMES} max).`;
	return null;
}
