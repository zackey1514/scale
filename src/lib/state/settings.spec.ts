import { describe, expect, it } from 'vitest';
import { SCALES, TUNINGS } from '../music/index';
import { FRET_COUNTS, LABEL_MODES, MAX_BOARDS, MAX_CAPO, Settings } from './settings.svelte';

const STORAGE_KEY = 'scale:settings';
const STANDARD = [4, 9, 2, 7, 11, 4];

const fakeStorage = (initial?: string) => {
	const items = new Map<string, string>();
	if (initial !== undefined) items.set(STORAGE_KEY, initial);
	return {
		items,
		getItem: (key: string) => items.get(key) ?? null,
		setItem: (key: string, value: string) => {
			items.set(key, value);
		}
	};
};

const restored = (saved: unknown) => {
	const settings = new Settings();
	settings.restore(fakeStorage(typeof saved === 'string' ? saved : JSON.stringify(saved)));
	return settings;
};

const snapshot = (settings: Settings) => ({
	boards: settings.boards.map((board) => ({ key: board.key, scaleId: board.scaleId })),
	tuning: [...settings.tuning],
	labelMode: settings.labelMode,
	frets: settings.frets,
	capo: settings.capo
});

const DEFAULTS = snapshot(new Settings());

describe('既定値', () => {
	it('C メジャー、スタンダード、両方表示、15フレット、カポなし', () => {
		expect(DEFAULTS).toEqual({
			boards: [{ key: 0, scaleId: SCALES[0].id }],
			tuning: STANDARD,
			labelMode: 'both',
			frets: 15,
			capo: 0
		});
	});

	it('選択肢の定数に既定値が含まれる', () => {
		expect(LABEL_MODES).toContain(DEFAULTS.labelMode);
		expect(FRET_COUNTS).toContain(DEFAULTS.frets);
	});

	it('tuning はプリセットのコピーで、変更してもプリセットを壊さない', () => {
		const settings = new Settings();
		settings.tune(0, 2);
		expect(TUNINGS[0].strings).toEqual(STANDARD);
		expect(new Settings().tuning).toEqual(STANDARD);
	});
});

describe('派生値', () => {
	it('scaleId に対応するスケールを返す', () => {
		const [board] = new Settings().boards;
		board.scaleId = 'dorian';
		expect(board.scale.id).toBe('dorian');
	});

	it('未知の scaleId なら先頭のスケールにする', () => {
		const [board] = new Settings().boards;
		board.scaleId = 'no-such-scale';
		expect(board.scale).toBe(SCALES[0]);
	});

	it('キーとスケールから構成音を求める', () => {
		const [board] = new Settings().boards;
		board.key = 9;
		board.scaleId = 'minor-pentatonic';
		expect(board.notes.map((note) => note.name)).toEqual(['A', 'C', 'D', 'E', 'G']);
	});

	it('黒鍵のキーは、スケールに合うほうの音名で綴る', () => {
		const [board] = new Settings().boards;
		board.key = 3;
		expect(board.keyName).toBe('E♭');
		expect(board.notes.map((note) => note.name)).toEqual(['E♭', 'F', 'G', 'A♭', 'B♭', 'C', 'D']);

		board.key = 1;
		board.scaleId = 'minor';
		expect(board.keyName).toBe('C♯');
		expect(board.notes[0].name).toBe('C♯');
	});

	it('C メジャーの noteNames は ♯ 表記の12音', () => {
		const { noteNames } = new Settings().boards[0];
		expect(noteNames).toHaveLength(12);
		expect(noteNames[1]).toBe('C♯');
		expect(noteNames[10]).toBe('A♯');
	});

	it('F メジャーの noteNames は ♭ 表記になる', () => {
		const [board] = new Settings().boards;
		board.key = 5;
		expect(board.noteNames).toHaveLength(12);
		expect(board.noteNames[1]).toBe('D♭');
		expect(board.noteNames[10]).toBe('B♭');
	});

	it('スタンダードなら preset.id は standard', () => {
		expect(new Settings().preset?.id).toBe('standard');
	});

	it('1弦変えると preset は undefined', () => {
		const settings = new Settings();
		settings.tune(0, 0);
		expect(settings.preset).toBeUndefined();
	});

	it('1弦ずつ変えてプリセットと一致すれば preset が見つかる', () => {
		const settings = new Settings();
		settings.tune(0, 2);
		expect(settings.preset?.id).toBe('drop-d');
	});
});

describe('addBoard と removeBoard', () => {
	it('末尾の指板と同じキーとスケールで追加する', () => {
		const settings = new Settings();
		settings.boards[0].key = 7;
		settings.boards[0].scaleId = 'dorian';
		settings.addBoard();
		expect(snapshot(settings).boards).toEqual([
			{ key: 7, scaleId: 'dorian' },
			{ key: 7, scaleId: 'dorian' }
		]);
	});

	it('追加した指板のキーを変えても元の指板は変わらない', () => {
		const settings = new Settings();
		settings.addBoard();
		settings.boards[1].key = 2;
		expect(settings.boards[0].key).toBe(0);
		expect(settings.boards[1].keyName).toBe('D');
	});

	it('MAX_BOARDS を超えては追加しない', () => {
		const settings = new Settings();
		for (let i = 0; i < MAX_BOARDS + 2; i++) settings.addBoard();
		expect(settings.boards).toHaveLength(MAX_BOARDS);
		expect(settings.canAddBoard).toBe(false);
	});

	it('指定した指板だけを削除する', () => {
		const settings = new Settings();
		settings.addBoard();
		settings.addBoard();
		settings.boards[1].key = 2;
		settings.boards[2].key = 4;
		settings.removeBoard(settings.boards[1].id);
		expect(settings.boards.map((board) => board.key)).toEqual([0, 4]);
	});

	it('最後の1枚は削除しない', () => {
		const settings = new Settings();
		expect(settings.canRemoveBoard).toBe(false);
		settings.removeBoard(settings.boards[0].id);
		expect(settings.boards).toHaveLength(1);
	});

	it('削除と追加を繰り返しても id は重複しない', () => {
		const settings = new Settings();
		settings.addBoard();
		settings.removeBoard(settings.boards[0].id);
		settings.addBoard();
		settings.restore(fakeStorage(JSON.stringify({ boards: [{}, {}, {}] })));
		const ids = settings.boards.map((board) => board.id);
		expect(new Set(ids).size).toBe(ids.length);
	});
});

describe('押さえた音とコード', () => {
	// スタンダードの開放 C: 5弦3フレット、4弦2フレット、3弦開放、2弦1フレット、1弦開放
	const holdOpenC = (settings: Settings) => {
		const [board] = settings.boards;
		board.toggleNote(1, 3);
		board.toggleNote(2, 2);
		board.toggleNote(3, 0);
		board.toggleNote(4, 1);
		board.toggleNote(5, 0);
		return board;
	};

	it('何も押さえていなければコードはない', () => {
		const [board] = new Settings().boards;
		expect(board.held).toEqual([]);
		expect(board.chords).toEqual([]);
	});

	it('押さえた位置を、低音弦から順に実音で返す', () => {
		const [board] = new Settings().boards;
		board.toggleNote(4, 1);
		board.toggleNote(1, 3);
		expect(board.held).toEqual([
			{ string: 1, fret: 3, pitchClass: 0 },
			{ string: 4, fret: 1, pitchClass: 0 }
		]);
	});

	it('同じ位置をもう一度押すと離し、同じ弦の別の位置を押すと移る', () => {
		const [board] = new Settings().boards;
		board.toggleNote(0, 3);
		board.toggleNote(0, 5);
		expect(board.held).toEqual([{ string: 0, fret: 5, pitchClass: 9 }]);
		board.toggleNote(0, 5);
		expect(board.held).toEqual([]);
	});

	it('押さえた音からコードと構成音を求める', () => {
		const board = holdOpenC(new Settings());
		expect(board.chords.map((chord) => chord.name)).toEqual(['C']);
		expect(board.chords[0].notes.map((note) => `${note.degree}:${note.name}`)).toEqual([
			'1:C',
			'3:E',
			'5:G'
		]);
	});

	it('いちばん低い弦の音を最低音として分数コードにする', () => {
		const board = holdOpenC(new Settings());
		board.toggleNote(0, 0);
		expect(board.chords[0].name).toBe('C/E');
	});

	it('省いた構成音は notes に含めない', () => {
		const [board] = new Settings().boards;
		// 6弦8フレット C、4弦8フレット B♭、3弦9フレット E
		board.toggleNote(0, 8);
		board.toggleNote(2, 8);
		board.toggleNote(3, 9);
		expect(board.chords[0].name).toBe('C7');
		expect(board.chords[0].notes.map((note) => note.name)).toEqual(['C', 'E', 'B♭']);
	});

	it('コードのルートは、その指板のキーとスケールに合わせて綴る', () => {
		const [board] = new Settings().boards;
		// 6弦11フレット D♯/E♭、5弦10フレット G、4弦8フレット A♯/B♭
		board.toggleNote(0, 11);
		board.toggleNote(1, 10);
		board.toggleNote(2, 8);
		board.key = 3;
		expect(board.chords[0].name).toBe('E♭');
		board.key = 4;
		expect(board.chords[0].name).toBe('D♯');
		expect(board.chords[0].notes.map((note) => note.name)).toEqual(['D♯', 'G', 'A♯']);
	});

	it('ルートを指定すると、そのルートのコードとして読む', () => {
		const [board] = new Settings().boards;
		// 5弦3フレット C、4弦2フレット E、3弦2フレット A。あとから2弦8フレット G を足す
		board.toggleNote(1, 3);
		board.toggleNote(2, 2);
		board.toggleNote(3, 2);
		expect(board.chords.map((chord) => chord.name)).toEqual(['Am/C']);
		board.toggleNote(4, 8);
		expect(board.chords.map((chord) => chord.name)).toEqual(['C6', 'Am7/C']);
		board.chordRoot = 9;
		expect(board.chords.map((chord) => chord.name)).toEqual(['Am7/C']);
		board.chordRoot = null;
		expect(board.chords[0].name).toBe('C6');
	});

	it('指定したルートは、押さえていなくても構成音に含める', () => {
		const [board] = new Settings().boards;
		// 4弦2フレット E、3弦3フレット B♭
		board.toggleNote(2, 2);
		board.toggleNote(3, 3);
		expect(board.chords).toEqual([]);
		board.chordRoot = 0;
		expect(board.chords[0].name).toBe('C7');
		expect(board.chords[0].notes.map((note) => note.name)).toEqual(['C', 'E', 'B♭']);
	});

	it('ルートを指定しても、何も押さえていなければコードはない', () => {
		const [board] = new Settings().boards;
		board.chordRoot = 0;
		expect(board.chords).toEqual([]);
	});

	it('スケール外の音のマーカーは、コードの構成音としての綴りにする', () => {
		const [board] = new Settings().boards;
		board.key = 3;
		board.scaleId = 'minor-pentatonic';
		expect(board.markerNames[4]).toBe('E');
		// 6弦2フレット G♭、5弦1フレット B♭、4弦2フレット E。G♭7 の ♭7 は F♭
		board.toggleNote(0, 2);
		board.toggleNote(1, 1);
		board.toggleNote(2, 2);
		expect(board.chords[0].name).toBe('G♭7');
		expect(board.markerNames[4]).toBe('F♭');
		expect(board.markerNames[6]).toBe('G♭');
	});

	it('チューニングを変えると、同じ位置でも音とコードが変わる', () => {
		const settings = new Settings();
		const board = holdOpenC(settings);
		// 3弦を G から G♯ に上げると、C E G が C E G♯ になる
		settings.tune(3, 8);
		expect(board.chords[0].name).toBe('Caug');
	});

	it('カポより手前とフレット数の外の位置は鳴らさず、設定を戻せばまた鳴る', () => {
		const settings = new Settings();
		const board = holdOpenC(settings);
		settings.capo = 2;
		expect(board.held.map((note) => note.string)).toEqual([1, 2]);
		settings.capo = 0;
		expect(board.held).toHaveLength(5);

		board.toggleNote(0, 15);
		settings.frets = 12;
		expect(board.held.map((note) => note.string)).not.toContain(0);
	});

	it('release ですべて離す', () => {
		const board = holdOpenC(new Settings());
		board.release();
		expect(board.held).toEqual([]);
	});

	it('押さえた位置は指板ごとで、追加した指板には引き継がず、保存もしない', () => {
		const settings = new Settings();
		holdOpenC(settings);
		settings.addBoard();
		expect(settings.boards[1].held).toEqual([]);

		const storage = fakeStorage();
		settings.save(storage);
		expect(storage.items.get(STORAGE_KEY)).not.toContain('fingering');
	});
});

describe('tune', () => {
	it('指定した弦だけを変える', () => {
		const settings = new Settings();
		settings.tune(5, 2);
		expect(settings.tuning).toEqual([4, 9, 2, 7, 11, 2]);
	});

	it('存在しない弦や不正なピッチクラスは無視する', () => {
		const settings = new Settings();
		settings.tune(6, 0);
		settings.tune(-1, 0);
		settings.tune(0, 12);
		settings.tune(0, 1.5);
		expect(settings.tuning).toEqual(STANDARD);
	});
});

describe('applyPreset', () => {
	it('プリセットの開放弦をコピーする', () => {
		const settings = new Settings();
		settings.applyPreset('dadgad');
		expect(settings.tuning).toEqual([2, 9, 2, 7, 9, 2]);
		expect(settings.preset?.id).toBe('dadgad');

		settings.tune(0, 0);
		expect(TUNINGS.find((tuning) => tuning.id === 'dadgad')?.strings[0]).toBe(2);
	});

	it('未知の id は何もしない', () => {
		const settings = new Settings();
		settings.applyPreset('dadgad');
		settings.applyPreset('no-such-tuning');
		expect(settings.preset?.id).toBe('dadgad');
	});
});

describe('save と restore', () => {
	it('scale:settings に JSON で保存する', () => {
		const storage = fakeStorage();
		new Settings().save(storage);
		expect(JSON.parse(storage.items.get(STORAGE_KEY) ?? '')).toEqual(DEFAULTS);
	});

	it('保存した設定を別のインスタンスで復元できる', () => {
		const storage = fakeStorage();
		const source = new Settings();
		source.boards[0].key = 3;
		source.boards[0].scaleId = 'lydian';
		source.addBoard();
		source.boards[1].key = 10;
		source.boards[1].scaleId = 'mixolydian';
		source.applyPreset('dadgad');
		source.tune(1, 6);
		source.labelMode = 'degree';
		source.frets = 24;
		source.capo = 3;
		source.save(storage);

		const target = new Settings();
		target.restore(storage);
		expect(snapshot(target)).toEqual(snapshot(source));
		expect(target.preset).toBeUndefined();
	});

	it('保存がなければ既定値のまま', () => {
		const settings = new Settings();
		settings.restore(fakeStorage());
		expect(snapshot(settings)).toEqual(DEFAULTS);
	});

	it('setItem が失敗しても例外を投げない', () => {
		const storage = {
			setItem: () => {
				throw new Error('QuotaExceededError');
			}
		};
		expect(() => new Settings().save(storage)).not.toThrow();
	});
});

describe('restore の不正値耐性', () => {
	it.each([
		['壊れた JSON', '{"key":'],
		['空文字', ''],
		['null', 'null'],
		['数値', '42'],
		['文字列', '"C"'],
		['配列', '[1,2,3]']
	])('%s は無視して既定値のまま', (_, raw) => {
		expect(snapshot(restored(raw))).toEqual(DEFAULTS);
	});

	it('getItem が失敗しても例外を投げない', () => {
		const settings = new Settings();
		const storage = {
			getItem: () => {
				throw new Error('SecurityError');
			}
		};
		expect(() => settings.restore(storage)).not.toThrow();
		expect(snapshot(settings)).toEqual(DEFAULTS);
	});

	it.each([
		['音名として読めないキー', { boards: [{ key: 'H' }] }],
		['ダブルシャープのキー', { boards: [{ key: 'C♯♯' }] }],
		['範囲外のキー', { boards: [{ key: 12 }] }],
		['整数でないキー', { boards: [{ key: 1.5 }] }],
		['null のキー', { boards: [{ key: null }] }],
		['未知のスケール id', { boards: [{ scaleId: 'no-such-scale' }] }],
		['文字列でないスケール id', { boards: [{ scaleId: null }] }],
		['空の boards', { boards: [] }],
		['オブジェクトでない指板だけの boards', { boards: [null, 'C', 1] }],
		['配列でない boards', { boards: 'C' }],
		['範囲外の弦', { tuning: [4, 9, 2, 7, 11, 12] }],
		['負の弦', { tuning: [-1, 9, 2, 7, 11, 4] }],
		['整数でない弦', { tuning: [4.5, 9, 2, 7, 11, 4] }],
		['数値でない弦', { tuning: ['4', 9, 2, 7, 11, 4] }],
		['null の弦', { tuning: [null, 9, 2, 7, 11, 4] }],
		['空の tuning', { tuning: [] }],
		['配列でない tuning', { tuning: 'EADGBE' }],
		['オブジェクトの tuning', { tuning: { 0: 4, length: 1 } }],
		['未知の labelMode', { labelMode: 'none' }],
		['FRET_COUNTS にない frets', { frets: 13 }],
		['文字列の frets', { frets: '24' }],
		['負の capo', { capo: -1 }],
		['MAX_CAPO を超える capo', { capo: MAX_CAPO + 1 }],
		['整数でない capo', { capo: 2.5 }],
		['文字列の capo', { capo: '2' }]
	])('%s は無視して既定値のまま', (_, saved) => {
		expect(snapshot(restored(saved))).toEqual(DEFAULTS);
	});

	it('1項目が不正でも他の正しい項目は復元する', () => {
		const settings = restored({
			boards: [{ key: 'H', scaleId: 'blues' }],
			tuning: [2, 9, 2, 7, 11, 99],
			labelMode: 'name',
			frets: 22
		});
		expect(snapshot(settings)).toEqual({
			...DEFAULTS,
			boards: [{ key: 0, scaleId: 'blues' }],
			labelMode: 'name',
			frets: 22
		});
	});

	it('不正な項目は、復元前に設定されていた値を変えない', () => {
		const settings = new Settings();
		settings.boards[0].key = 7;
		settings.restore(fakeStorage(JSON.stringify({ boards: [{ key: 'H' }], frets: 12 })));
		expect(settings.boards[0].key).toBe(7);
		expect(settings.frets).toBe(12);
	});

	it('不正な指板は飛ばし、残りを順に復元する', () => {
		const settings = restored({ boards: [null, { key: 2 }, 3, { key: 9, scaleId: 'blues' }] });
		expect(snapshot(settings).boards).toEqual([
			{ key: 2, scaleId: SCALES[0].id },
			{ key: 9, scaleId: 'blues' }
		]);
	});

	it('MAX_BOARDS を超える指板は切り捨てる', () => {
		const boards = Array.from({ length: MAX_BOARDS + 3 }, () => ({ key: 4 }));
		expect(restored({ boards }).boards).toHaveLength(MAX_BOARDS);
	});

	it('保存より多く開いていた指板は、復元で保存の枚数に戻る', () => {
		const settings = new Settings();
		settings.addBoard();
		settings.addBoard();
		settings.restore(fakeStorage(JSON.stringify({ boards: [{ key: 2 }] })));
		expect(snapshot(settings).boards).toEqual([{ key: 2, scaleId: SCALES[0].id }]);
	});

	it('指板が1枚だった頃の保存(直下の key と scaleId)も復元する', () => {
		const settings = restored({ key: 'E♭', scaleId: 'lydian', frets: 22 });
		expect(snapshot(settings)).toEqual({
			...DEFAULTS,
			boards: [{ key: 3, scaleId: 'lydian' }],
			frets: 22
		});
	});

	it('キーを音名で保存していた頃の boards も、ピッチクラスに直して復元する', () => {
		const settings = restored({ boards: [{ key: 'C♯' }, { key: 'D♭' }, { key: 'B' }] });
		expect(settings.boards.map((board) => board.key)).toEqual([1, 1, 11]);
	});

	it('余分な項目があっても正しい項目は復元する', () => {
		expect(restored({ boards: [{ key: 2, unknown: true }], unknown: true }).boards[0].key).toBe(2);
	});
});
