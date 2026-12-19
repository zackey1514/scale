import { describe, expect, it } from 'vitest';
import { CHORD_TYPES, chordName, detectChords, pitchClass, pitchClassName } from './index';

const SHARP_NAMES = Array.from({ length: 12 }, (_, index) => pitchClassName(index));
const FLAT_NAMES = Array.from({ length: 12 }, (_, index) => pitchClassName(index, true));

/** 低い音から順に並べた音名から、コードネームの候補を返す */
const detect = (notes: string, names = SHARP_NAMES) =>
	detectChords(notes.split(' ').map(pitchClass)).map((chord) => chordName(chord, names));

describe('detectChords', () => {
	it('三和音を判定する', () => {
		expect(detect('C E G')[0]).toBe('C');
		expect(detect('A C E')[0]).toBe('Am');
		expect(detect('B D F')[0]).toBe('Bdim');
		expect(detect('C E G♯')[0]).toBe('Caug');
		expect(detect('D G A')[0]).toBe('Dsus4');
		expect(detect('D E A')[0]).toBe('Dsus2');
	});

	it('四和音を判定する', () => {
		expect(detect('G B D F')[0]).toBe('G7');
		expect(detect('C E G B')[0]).toBe('CM7');
		expect(detect('D F A C')[0]).toBe('Dm7');
		expect(detect('A C E G♯')[0]).toBe('AmM7');
		expect(detect('B D F A')[0]).toBe('Bm7♭5');
		expect(detect('B D F A♭')[0]).toBe('Bdim7');
	});

	it('テンションを判定する', () => {
		expect(detect('C E G D')[0]).toBe('Cadd9');
		expect(detect('C E G B♭ D')[0]).toBe('C9');
		expect(detect('E G♯ D G')[0]).toBe('E7♯9');
		expect(detect('G B F E')[0]).toBe('G13');
	});

	it('同じ音が重なっていても、オクターブ違いとして1つに数える', () => {
		// 開放の E メジャー: E B E G♯ B E
		expect(detect('E B E G♯ B E')).toEqual(['E']);
	});

	it('2音ならパワーコードだけを判定する', () => {
		expect(detect('E B')).toEqual(['E5']);
		expect(detect('B E')).toEqual(['E5/B']);
		expect(detect('C E')).toEqual([]);
	});

	it('1音以下では判定しない', () => {
		expect(detect('C')).toEqual([]);
		expect(detect('C C')).toEqual([]);
		expect(detectChords([])).toEqual([]);
	});

	it('最低音がルートでなければ分数コードにする', () => {
		expect(detect('E G C')[0]).toBe('C/E');
		expect(detect('F♯ D A')[0]).toBe('D/F♯');
	});

	it('7th 以上は5度を省いても判定する', () => {
		expect(detect('C E B♭')[0]).toBe('C7');
		expect(detect('C B♭ E')[0]).toBe('C7');
		expect(detect('A G C')[0]).toBe('Am7');
	});

	it('解釈が複数あれば、最低音がルートのものを先にする', () => {
		expect(detect('C E G A')).toEqual(['C6', 'Am7/C']);
		expect(detect('A C E G')).toEqual(['Am7', 'C6/A']);
		expect(detect('C F G')).toEqual(['Csus4', 'Fsus2/C', 'G7sus4/C']);
	});

	it('同じルートの解釈は1つにまとめる', () => {
		// C7♭5 は、5度と9度を省いた C7♯11 とも読める
		const names = detect('C E G♭ B♭');
		expect(names[0]).toBe('C7♭5');
		expect(names.filter((name) => name.startsWith('C'))).toHaveLength(1);
	});

	it('当てはまるコードがなければ空', () => {
		expect(detect('C C♯ D')).toEqual([]);
	});

	it('どのコードも、すべての構成音を鳴らせばルートが最低音の形で判定される', () => {
		for (const type of CHORD_TYPES) {
			const [chord] = detectChords(degreesToPitchClasses(type.degrees));
			expect(chord?.root, type.symbol).toBe(0);
			expect(chord?.bass, type.symbol).toBe(0);
		}
	});
});

describe('ルートを指定した detectChords', () => {
	const detectWith = (root: string, notes: string) =>
		detectChords(notes.split(' ').map(pitchClass), pitchClass(root)).map((chord) =>
			chordName(chord, SHARP_NAMES)
		);

	it('指定したルートの解釈だけを返す', () => {
		expect(detectWith('A', 'C E G A')).toEqual(['Am7/C']);
		expect(detectWith('C', 'A C E G')).toEqual(['C6/A']);
		expect(detectWith('F', 'C F G')).toEqual(['Fsus2/C']);
	});

	it('ルートが鳴っていなくても判定し、分数コードにはしない', () => {
		expect(detectWith('C', 'E B♭')).toEqual(['C7']);
		expect(detectWith('C', 'E G B')).toEqual(['CM7']);
		expect(detectWith('A', 'C E G')).toEqual(['Am7']);
		expect(detectWith('D', 'F♯ C E')).toEqual(['D9']);
	});

	it('1音でも、ルートと合わせて読めれば判定する', () => {
		expect(detectWith('C', 'G')).toEqual(['C5']);
		expect(detectWith('C', 'C')).toEqual([]);
		expect(detectWith('C', 'E')).toEqual([]);
	});

	it('指定したルートで読めなければ空', () => {
		expect(detectWith('C♯', 'C E G')).toEqual([]);
	});
});

describe('chordName', () => {
	it('渡した音名でルートと最低音を綴る', () => {
		expect(detect('E♭ G B♭', FLAT_NAMES)[0]).toBe('E♭');
		expect(detect('D♯ G A♯', SHARP_NAMES)[0]).toBe('D♯');
		expect(detect('B♭ E♭ G', FLAT_NAMES)[0]).toBe('E♭/B♭');
	});
});

function degreesToPitchClasses(degrees: readonly string[]): number[] {
	const MAJOR = [0, 2, 4, 5, 7, 9, 11];
	return degrees.map((degree) => {
		const number = Number.parseInt(degree.replace(/[♯♭]/g, ''), 10);
		const sharps = degree.split('♯').length - 1;
		const flats = degree.split('♭').length - 1;
		return (MAJOR[(number - 1) % 7] + sharps - flats + 12) % 12;
	});
}
