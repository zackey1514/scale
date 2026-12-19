import {
	accidentalOffset,
	keySpellings,
	LETTER_PITCH_CLASSES,
	LETTERS,
	letterIndex,
	mod,
	pitchClass,
	pitchClassName
} from './notes';

export type Scale = {
	id: string;
	name: string;
	/** メジャースケールを基準にしたディグリー。例: ['1', '♭3', '5'] */
	degrees: readonly string[];
};

const scale = (id: string, name: string, degrees: string): Scale => ({
	id,
	name,
	degrees: degrees.split(' ')
});

export const SCALES: readonly Scale[] = [
	scale('major', 'メジャー', '1 2 3 4 5 6 7'),
	scale('minor', 'ナチュラルマイナー', '1 2 ♭3 4 5 ♭6 ♭7'),
	scale('major-pentatonic', 'メジャーペンタトニック', '1 2 3 5 6'),
	scale('minor-pentatonic', 'マイナーペンタトニック', '1 ♭3 4 5 ♭7'),
	scale('blues', 'ブルース', '1 ♭3 4 ♭5 5 ♭7'),
	scale('harmonic-minor', 'ハーモニックマイナー', '1 2 ♭3 4 5 ♭6 7'),
	scale('melodic-minor', 'メロディックマイナー', '1 2 ♭3 4 5 6 7'),
	scale('dorian', 'ドリアン', '1 2 ♭3 4 5 6 ♭7'),
	scale('phrygian', 'フリジアン', '1 ♭2 ♭3 4 5 ♭6 ♭7'),
	scale('lydian', 'リディアン', '1 2 3 ♯4 5 6 7'),
	scale('mixolydian', 'ミクソリディアン', '1 2 3 4 5 6 ♭7'),
	scale('locrian', 'ロクリアン', '1 ♭2 ♭3 4 ♭5 ♭6 ♭7'),
	scale('phrygian-dominant', 'フリジアンドミナント', '1 ♭2 3 4 5 ♭6 ♭7'),
	scale('lydian-dominant', 'リディアン♭7', '1 2 3 ♯4 5 6 ♭7'),
	scale('altered', 'オルタード', '1 ♭2 ♯2 3 ♭5 ♯5 ♭7'),
	scale('whole-tone', 'ホールトーン', '1 2 3 ♯4 ♯5 ♭7'),
	scale('diminished', 'ディミニッシュ', '1 2 ♭3 4 ♭5 ♭6 6 7'),
	scale('half-whole-diminished', 'コンビネーションオブディミニッシュ', '1 ♭2 ♭3 3 ♯4 5 6 ♭7')
];

export type ScaleNote = {
	pitchClass: number;
	name: string;
	degree: string;
	isRoot: boolean;
};

/** ディグリーの数字に対応する幹音で綴ったときの、各構成音の幹音と臨時記号の数(♯ が正) */
function spell(key: string, scale: Scale) {
	const rootLetter = letterIndex(key);
	const rootPitchClass = pitchClass(key);

	return scale.degrees.map((degree) => {
		const step = Number.parseInt(degree.replace(/[♯♭]/g, ''), 10) - 1;
		const letter = (rootLetter + step) % 7;
		const notePitchClass = mod(
			rootPitchClass + LETTER_PITCH_CLASSES[step] + accidentalOffset(degree),
			12
		);
		const accidental = mod(notePitchClass - LETTER_PITCH_CLASSES[letter] + 6, 12) - 6;
		return { degree, letter, accidental, pitchClass: notePitchClass };
	});
}

/**
 * キーとスケールから構成音を求める。
 * 音名はディグリーの数字に対応する幹音で綴る(F メジャーの4度は A♯ ではなく B♭)。
 * ダブルシャープやダブルフラットになる音だけは、読みやすい異名同音に置き換える。
 */
export function scaleNotes(key: string, scale: Scale): ScaleNote[] {
	const flatKey = key.includes('♭');

	return spell(key, scale).map(({ degree, letter, accidental, pitchClass }) => ({
		pitchClass,
		name:
			Math.abs(accidental) <= 1
				? LETTERS[letter] + ['♭', '', '♯'][accidental + 1]
				: pitchClassName(pitchClass, flatKey),
		degree,
		isRoot: degree === '1'
	}));
}

/**
 * ルートのピッチクラスとスケールから、キーの綴りを決める(D♯/E♭ のメジャーなら E♭)。
 * 構成音を綴ったときに臨時記号が少ないほうを選ぶ。7音のスケールでは調号の少ないほうと一致する。
 * ダブルシャープとダブルフラットは2つと数え、同数ならよく使われる呼び名にする。
 */
export function keyName(root: number, scale: Scale): string {
	const cost = (key: string) =>
		spell(key, scale).reduce((sum, note) => sum + Math.abs(note.accidental), 0);
	// sort は安定なので、同数なら keySpellings の並び(よく使われるほうが先)が残る
	return keySpellings(root).sort((a, b) => cost(a) - cost(b))[0];
}

/** スケール外の音を ♭ で書くほうが自然かどうか(構成音に ♭ が多ければ true) */
export function prefersFlats(notes: readonly ScaleNote[]): boolean {
	const count = (mark: string) => notes.filter((note) => note.name.includes(mark)).length;
	return count('♭') > count('♯');
}
