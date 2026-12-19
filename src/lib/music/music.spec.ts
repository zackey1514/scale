import { describe, expect, it } from 'vitest';
import {
	findTuning,
	KEY_LABELS,
	keyName,
	keySpellings,
	pitchClass,
	pitchClassName,
	prefersFlats,
	SCALES,
	scaleNotes,
	TUNINGS
} from './index';

const scaleById = (id: string) => {
	const found = SCALES.find((scale) => scale.id === id);
	if (!found) throw new Error(`スケールがありません: ${id}`);
	return found;
};
const names = (key: string, id: string) => scaleNotes(key, scaleById(id)).map((note) => note.name);

describe('pitchClass', () => {
	it('音名をピッチクラスに変換する', () => {
		expect(pitchClass('C')).toBe(0);
		expect(pitchClass('F♯')).toBe(6);
		expect(pitchClass('G♭')).toBe(6);
		expect(pitchClass('B')).toBe(11);
	});

	it('オクターブをまたぐ異名同音も 0〜11 に収める', () => {
		expect(pitchClass('C♭')).toBe(11);
		expect(pitchClass('B♯')).toBe(0);
	});

	it('ピッチクラスを ♯ または ♭ の音名に戻す', () => {
		expect(pitchClassName(1)).toBe('C♯');
		expect(pitchClassName(1, true)).toBe('D♭');
	});
});

describe('scaleNotes', () => {
	it('C メジャーは幹音だけになる', () => {
		expect(names('C', 'major')).toEqual(['C', 'D', 'E', 'F', 'G', 'A', 'B']);
	});

	it('ディグリーに合う幹音で綴る', () => {
		expect(names('F', 'major')).toEqual(['F', 'G', 'A', 'B♭', 'C', 'D', 'E']);
		expect(names('F♯', 'major')).toEqual(['F♯', 'G♯', 'A♯', 'B', 'C♯', 'D♯', 'E♯']);
		expect(names('E♭', 'minor')).toEqual(['E♭', 'F', 'G♭', 'A♭', 'B♭', 'C♭', 'D♭']);
	});

	it('ペンタトニックとブルース', () => {
		expect(names('A', 'minor-pentatonic')).toEqual(['A', 'C', 'D', 'E', 'G']);
		expect(names('C', 'blues')).toEqual(['C', 'E♭', 'F', 'G♭', 'G', 'B♭']);
	});

	it('8音のスケールでも同じ音が重複しない', () => {
		const notes = scaleNotes('C', scaleById('diminished'));
		expect(notes.map((note) => note.name)).toEqual(['C', 'D', 'E♭', 'F', 'G♭', 'A♭', 'A', 'B']);
		expect(new Set(notes.map((note) => note.pitchClass)).size).toBe(8);
	});

	it('ダブルシャープになる音は読みやすい異名同音にする', () => {
		// G♯ メジャーの7度は理論上 F𝄪
		expect(names('G♯', 'major').at(-1)).toBe('G');
	});

	it('ルートは 1 度だけ', () => {
		const notes = scaleNotes('D', scaleById('dorian'));
		expect(notes.filter((note) => note.isRoot).map((note) => note.name)).toEqual(['D']);
	});

	it('すべてのキーとスケールで、構成音がディグリーどおりの音程になる', () => {
		const keys = KEY_LABELS.flatMap((_, root) => keySpellings(root));
		expect(keys).toHaveLength(17);
		for (const key of keys) {
			for (const scale of SCALES) {
				const notes = scaleNotes(key, scale);
				expect(notes).toHaveLength(scale.degrees.length);
				expect(notes[0].pitchClass).toBe(pitchClass(key));
				for (const note of notes) {
					expect(pitchClass(note.name), `${key} ${scale.name} ${note.degree}`).toBe(
						note.pitchClass
					);
				}
			}
		}
	});
});

describe('keyName', () => {
	const keyNames = (id: string) => KEY_LABELS.map((_, root) => keyName(root, scaleById(id)));

	it('ボタンのラベルは黒鍵だけ ♯ と ♭ を併記する', () => {
		expect(KEY_LABELS).toEqual([
			'C',
			'C♯/D♭',
			'D',
			'D♯/E♭',
			'E',
			'F',
			'F♯/G♭',
			'G',
			'G♯/A♭',
			'A',
			'A♯/B♭',
			'B'
		]);
	});

	it('メジャーは調号の少ないほうで綴る', () => {
		expect(keyNames('major')).toEqual([
			'C',
			'D♭',
			'D',
			'E♭',
			'E',
			'F',
			'F♯',
			'G',
			'A♭',
			'A',
			'B♭',
			'B'
		]);
	});

	it('ナチュラルマイナーは調号の少ないほうで綴る', () => {
		expect(keyNames('minor')).toEqual([
			'C',
			'C♯',
			'D',
			'E♭',
			'E',
			'F',
			'F♯',
			'G',
			'G♯',
			'A',
			'B♭',
			'B'
		]);
	});

	it('モードは親のメジャースケールの調号で決まる', () => {
		// F♯ リディアンは C♯ メジャー(♯7つ)、G♭ リディアンは D♭ メジャー(♭5つ)の音
		expect(keyName(6, scaleById('lydian'))).toBe('G♭');
		// A♯ ロクリアンは B メジャー(♯5つ)、B♭ ロクリアンは C♭ メジャー(♭7つ)の音
		expect(keyName(10, scaleById('locrian'))).toBe('A♯');
	});

	it('ダブルシャープやダブルフラットが要る綴りは避ける', () => {
		// G♯ ハーモニックマイナーは F𝄪、D♭ ハーモニックマイナーは B𝄫 が要る
		expect(keyName(1, scaleById('harmonic-minor'))).toBe('C♯');
		expect(keyName(3, scaleById('harmonic-minor'))).toBe('E♭');
	});

	it('臨時記号が同数なら、よく使われる呼び名にする', () => {
		expect(keyName(6, scaleById('major'))).toBe('F♯');
		expect(keyName(3, scaleById('minor'))).toBe('E♭');
		expect(keyName(1, scaleById('mixolydian'))).toBe('D♭');
	});

	it('どのスケールでも、綴りはルートのピッチクラスと一致する', () => {
		for (const scale of SCALES) {
			for (let root = 0; root < 12; root++) {
				expect(pitchClass(keyName(root, scale)), `${root} ${scale.name}`).toBe(root);
			}
		}
	});
});

describe('prefersFlats', () => {
	it('♭ の多いスケールでは ♭ 表記を選ぶ', () => {
		expect(prefersFlats(scaleNotes('F', scaleById('major')))).toBe(true);
		expect(prefersFlats(scaleNotes('G', scaleById('major')))).toBe(false);
		expect(prefersFlats(scaleNotes('C', scaleById('major')))).toBe(false);
	});
});

describe('tunings', () => {
	it('スタンダードは低音弦から E A D G B E', () => {
		expect(TUNINGS[0].strings).toEqual([4, 9, 2, 7, 11, 4]);
	});

	it('開放弦の並びからプリセットを見つける', () => {
		expect(findTuning([2, 9, 2, 7, 11, 4])?.id).toBe('drop-d');
		expect(findTuning([2, 9, 2, 7, 9, 2])?.id).toBe('dadgad');
		expect(findTuning([5, 9, 0, 7, 0, 4])?.id).toBe('facgce');
	});

	it('どのプリセットとも違えば undefined', () => {
		expect(findTuning([0, 9, 2, 7, 11, 4])).toBeUndefined();
	});
});
