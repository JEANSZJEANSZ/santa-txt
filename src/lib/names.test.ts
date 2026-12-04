import { describe, expect, test } from 'vitest';
import { parseNames, namesError } from './names';

describe('parseNames', () => {
	test('splits lines and commas, trims, and drops blanks', () => {
		expect(parseNames('  Ana \nBen,  Cara\n\n ,Dev  ')).toEqual(['Ana', 'Ben', 'Cara', 'Dev']);
	});

	test('collapses repeated spaces inside a name', () => {
		expect(parseNames('Mary    Jane')).toEqual(['Mary Jane']);
	});
});

describe('namesError', () => {
	test('asks for at least 3 people', () => {
		expect(namesError(['Ana', 'Ben'])).toBe('Add at least 3 names.');
	});

	test('rejects duplicates regardless of case', () => {
		expect(namesError(['Ana', 'Ben', 'ana'])).toBe('“ana” is listed twice. Add a last initial to tell them apart.');
	});

	test('rejects names longer than 24 characters', () => {
		const long = 'A'.repeat(25);
		expect(namesError(['Ana', 'Ben', long])).toBe(`“${long}” is too long (24 characters max).`);
	});

	test('rejects more than 60 people', () => {
		const many = Array.from({ length: 61 }, (_, i) => `P${i}`);
		expect(namesError(many)).toBe('That is too many people (60 max).');
	});

	test('accepts a valid list', () => {
		expect(namesError(['Ana', 'Ben', 'Cara'])).toBeNull();
	});
});
