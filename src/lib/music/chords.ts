import { degreeInterval, mod } from './notes';

export type ChordType = {
	/** ルートの音名の後ろに付ける記号。メジャーは空 */
	symbol: string;
	/** メジャースケールを基準にしたディグリー。9 以上のテンションも書ける */
	degrees: readonly string[];
	/** 鳴っていなくてもそのコードとみなすディグリー */
	omittable: readonly string[];
};

/** かっこで囲んだディグリーは省略できる。ギターでは 7th 以上のコードの5度をよく省く */
const chord = (symbol: string, degrees: string): ChordType => {
	const tokens = degrees.split(' ');
	const strip = (token: string) => token.replace(/[()]/g, '');
	return {
		symbol,
		degrees: tokens.map(strip),
		omittable: tokens.filter((token) => token.startsWith('(')).map(strip)
	};
};

/** 判定できるコード。同じ音の集まりに複数が当てはまるときは、上にあるものを優先する */
export const CHORD_TYPES: readonly ChordType[] = [
	chord('', '1 3 5'),
	chord('m', '1 ♭3 5'),
	chord('5', '1 5'),
	chord('dim', '1 ♭3 ♭5'),
	chord('aug', '1 3 ♯5'),
	chord('sus4', '1 4 5'),
	chord('sus2', '1 2 5'),
	chord('7', '1 3 (5) ♭7'),
	chord('M7', '1 3 (5) 7'),
	chord('m7', '1 ♭3 (5) ♭7'),
	chord('mM7', '1 ♭3 (5) 7'),
	chord('m7♭5', '1 ♭3 ♭5 ♭7'),
	chord('dim7', '1 ♭3 ♭5 ♭♭7'),
	// 6 の5度を省くと、6度をルートにしたマイナーコードと区別できない
	chord('6', '1 3 5 6'),
	chord('m6', '1 ♭3 5 6'),
	chord('7sus4', '1 4 (5) ♭7'),
	chord('7♭5', '1 3 ♭5 ♭7'),
	chord('7♯5', '1 3 ♯5 ♭7'),
	chord('add9', '1 3 5 9'),
	chord('m(add9)', '1 ♭3 5 9'),
	chord('69', '1 3 (5) 6 9'),
	chord('9', '1 3 (5) ♭7 9'),
	chord('M9', '1 3 (5) 7 9'),
	chord('m9', '1 ♭3 (5) ♭7 9'),
	chord('7♭9', '1 3 (5) ♭7 ♭9'),
	chord('7♯9', '1 3 (5) ♭7 ♯9'),
	chord('m11', '1 ♭3 (5) ♭7 (9) 11'),
	chord('7♯11', '1 3 (5) ♭7 (9) ♯11'),
	chord('7♭13', '1 3 (5) ♭7 (9) ♭13'),
	chord('13', '1 3 (5) ♭7 (9) 13')
];

export type Chord = {
	/** ルートのピッチクラス */
	root: number;
	/** 最低音のピッチクラス。ルートと違えば分数コードになる */
	bass: number;
	type: ChordType;
};

/**
 * 鳴っている音からコードを判定する。pitchClasses は低い音から順に渡し、先頭を最低音とみなす。
 * root を渡さなければ、鳴っている音のどれかをルートにして、過不足なく当てはまるコードを返す。
 * 解釈が複数あれば、最低音がルートのもの、省いた音が少ないもの、の順に並べる。ルートごとに1つだけ返す。
 * root を渡せば、そのルートのコードとしてだけ読む。ルートが鳴っていない形(ルート省略)も判定できる。
 */
export function detectChords(pitchClasses: readonly number[], root?: number): Chord[] {
	const sounding = [...new Set(pitchClasses.map((pitchClass) => mod(pitchClass, 12)))];
	const given = root === undefined ? undefined : mod(root, 12);
	// 指定したルートは、ベースなど別の楽器が鳴らしているものとして数える
	const tones = given === undefined ? sounding : [...new Set([...sounding, given])];
	if (tones.length < 2) return [];
	// 鳴っていないルートは下で鳴っているとみなすので、分数コードにしない
	const bass = given !== undefined && !sounding.includes(given) ? given : sounding[0];

	return (given === undefined ? tones : [given])
		.flatMap((root) => {
			const intervals = new Set(tones.map((pitchClass) => mod(pitchClass - root, 12)));
			const candidates = CHORD_TYPES.flatMap((type, order) => {
				const missing = type.degrees.filter((degree) => !intervals.has(degreeInterval(degree)));
				const fits =
					intervals.size === type.degrees.length - missing.length &&
					missing.every((degree) => type.omittable.includes(degree));
				return fits ? { root, bass, type, omitted: missing.length, order } : [];
			});
			candidates.sort((a, b) => a.omitted - b.omitted || a.order - b.order);
			return candidates.slice(0, 1);
		})
		.sort(
			(a, b) =>
				Number(a.root !== bass) - Number(b.root !== bass) ||
				a.omitted - b.omitted ||
				a.order - b.order
		)
		.map(({ root, type }) => ({ root, bass, type }));
}

/** コードネーム。names は添字がピッチクラスの音名(12個)で、ルートと最低音の綴りを決める */
export function chordName(chord: Chord, names: readonly string[]): string {
	const slash = chord.bass === chord.root ? '' : `/${names[chord.bass]}`;
	return `${names[chord.root]}${chord.type.symbol}${slash}`;
}
