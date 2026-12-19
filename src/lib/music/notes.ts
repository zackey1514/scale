/** 音名とピッチクラス(C = 0 … B = 11)の変換 */

export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
export const LETTER_PITCH_CLASSES = [0, 2, 4, 5, 7, 9, 11] as const;

const SHARP_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'] as const;
const FLAT_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'] as const;

/** 選べるキー。C♯ と D♭ のような異名同音は、スケールの綴りが変わるので別々に持つ */
export const KEYS = [
	'C',
	'C♯',
	'D♭',
	'D',
	'D♯',
	'E♭',
	'E',
	'F',
	'F♯',
	'G♭',
	'G',
	'G♯',
	'A♭',
	'A',
	'A♯',
	'B♭',
	'B'
] as const;
export type Key = (typeof KEYS)[number];

export const mod = (value: number, modulus: number) => ((value % modulus) + modulus) % modulus;

/** 文字列中の ♯ を +1、♭ を -1 として合計する */
export function accidentalOffset(text: string): number {
	let offset = 0;
	for (const char of text) {
		if (char === '♯') offset += 1;
		else if (char === '♭') offset -= 1;
	}
	return offset;
}

/** 音名の幹音(C〜B)が LETTERS の何番目か */
export function letterIndex(name: string): number {
	const index = LETTERS.indexOf(name[0] as (typeof LETTERS)[number]);
	if (index < 0) throw new Error(`音名として読めません: ${name}`);
	return index;
}

export function pitchClass(name: string): number {
	return mod(LETTER_PITCH_CLASSES[letterIndex(name)] + accidentalOffset(name), 12);
}

export function pitchClassName(pitchClass: number, flat = false): string {
	return (flat ? FLAT_NAMES : SHARP_NAMES)[mod(pitchClass, 12)];
}
