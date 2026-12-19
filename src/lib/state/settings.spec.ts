import { describe, expect, it } from 'vitest';
import { SCALES, TUNINGS } from '../music/index';
import { FRET_COUNTS, LABEL_MODES, MAX_CAPO, Settings } from './settings.svelte';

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
	key: settings.key,
	scaleId: settings.scaleId,
	tuning: [...settings.tuning],
	labelMode: settings.labelMode,
	frets: settings.frets,
	capo: settings.capo
});

const DEFAULTS = snapshot(new Settings());

describe('既定値', () => {
	it('C メジャー、スタンダード、両方表示、15フレット、カポなし', () => {
		expect(DEFAULTS).toEqual({
			key: 'C',
			scaleId: SCALES[0].id,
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
		const settings = new Settings();
		settings.scaleId = 'dorian';
		expect(settings.scale.id).toBe('dorian');
	});

	it('未知の scaleId なら先頭のスケールにする', () => {
		const settings = new Settings();
		settings.scaleId = 'no-such-scale';
		expect(settings.scale).toBe(SCALES[0]);
	});

	it('キーとスケールから構成音を求める', () => {
		const settings = new Settings();
		settings.key = 'A';
		settings.scaleId = 'minor-pentatonic';
		expect(settings.notes.map((note) => note.name)).toEqual(['A', 'C', 'D', 'E', 'G']);
	});

	it('C メジャーの noteNames は ♯ 表記の12音', () => {
		const { noteNames } = new Settings();
		expect(noteNames).toHaveLength(12);
		expect(noteNames[1]).toBe('C♯');
		expect(noteNames[10]).toBe('A♯');
	});

	it('F メジャーの noteNames は ♭ 表記になる', () => {
		const settings = new Settings();
		settings.key = 'F';
		expect(settings.noteNames).toHaveLength(12);
		expect(settings.noteNames[1]).toBe('D♭');
		expect(settings.noteNames[10]).toBe('B♭');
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
		source.key = 'E♭';
		source.scaleId = 'lydian';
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
		['未知のキー', { key: 'H' }],
		['文字列でないキー', { key: 0 }],
		['未知のスケール id', { scaleId: 'no-such-scale' }],
		['文字列でないスケール id', { scaleId: null }],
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
			key: 'H',
			scaleId: 'blues',
			tuning: [2, 9, 2, 7, 11, 99],
			labelMode: 'name',
			frets: 22
		});
		expect(snapshot(settings)).toEqual({
			...DEFAULTS,
			scaleId: 'blues',
			labelMode: 'name',
			frets: 22
		});
	});

	it('不正な項目は、復元前に設定されていた値を変えない', () => {
		const settings = new Settings();
		settings.key = 'G';
		settings.restore(fakeStorage(JSON.stringify({ key: 'H', frets: 12 })));
		expect(settings.key).toBe('G');
		expect(settings.frets).toBe(12);
	});

	it('余分な項目があっても正しい項目は復元する', () => {
		expect(restored({ key: 'D', unknown: true }).key).toBe('D');
	});
});
