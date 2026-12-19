/** 音名とピッチクラス(C = 0 … B = 11)の変換 */

export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
export const LETTER_PITCH_CLASSES = [0, 2, 4, 5, 7, 9, 11] as const;

const SHARP_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'] as const;
const FLAT_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'] as const;

/**
 * キーのボタンに出すラベル。添字がルートのピッチクラス。
 * 黒鍵は ♯ と ♭ を併記し、どちらで綴るかはスケールを見て keyName が決める
 */
export const KEY_LABELS: readonly string[] = SHARP_NAMES.map((sharp, index) =>
	sharp === FLAT_NAMES[index] ? sharp : `${sharp}/${FLAT_NAMES[index]}`
);

/** 黒鍵の、単独でよく使われるほうの呼び名。メジャーキーにしたとき調号が少ないほうにあたる */
const COMMON_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'] as const;

/** ルートの綴りの候補。先頭がよく使われるほうで、白鍵は1つだけ */
export function keySpellings(pitchClass: number): string[] {
	const index = mod(pitchClass, 12);
	return [...new Set([COMMON_NAMES[index], SHARP_NAMES[index], FLAT_NAMES[index]])];
}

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

/** ディグリー('♭3'、'♯11' など)の数字が、ルートの幹音から数えて何番目の幹音か(0〜6) */
export function degreeStep(degree: string): number {
	return mod(Number.parseInt(degree.replace(/[♯♭]/g, ''), 10) - 1, 7);
}

/** ディグリーの、ルートからの半音数(0〜11) */
export function degreeInterval(degree: string): number {
	return mod(LETTER_PITCH_CLASSES[degreeStep(degree)] + accidentalOffset(degree), 12);
}
