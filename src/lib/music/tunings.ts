import { pitchClass } from './notes';

export type Tuning = {
	id: string;
	name: string;
	/** 開放弦のピッチクラス。低音弦(6弦)から高音弦(1弦)の順 */
	strings: readonly number[];
};

const tuning = (id: string, name: string, notes: string): Tuning => ({
	id,
	name,
	strings: notes.split(' ').map(pitchClass)
});

export const TUNINGS: readonly Tuning[] = [
	tuning('standard', 'スタンダード', 'E A D G B E'),
	tuning('half-step-down', '半音下げ', 'E♭ A♭ D♭ G♭ B♭ E♭'),
	tuning('whole-step-down', '全音下げ', 'D G C F A D'),
	tuning('drop-d', 'ドロップD', 'D A D G B E'),
	tuning('drop-c', 'ドロップC', 'C G C F A D'),
	tuning('dadgad', 'DADGAD', 'D A D G A D'),
	tuning('open-g', 'オープンG', 'D G D G B D'),
	tuning('open-d', 'オープンD', 'D A D F♯ A D'),
	tuning('open-e', 'オープンE', 'E B E G♯ B E'),
	tuning('open-c', 'オープンC', 'C G C G C E')
];

/** 開放弦の並びが一致するプリセットを探す。1弦ずつ変えた結果どれとも違えば undefined */
export function findTuning(strings: readonly number[]): Tuning | undefined {
	return TUNINGS.find(
		(candidate) =>
			candidate.strings.length === strings.length &&
			candidate.strings.every((pitch, index) => pitch === strings[index])
	);
}
