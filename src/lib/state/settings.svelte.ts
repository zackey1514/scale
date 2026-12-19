import {
	findTuning,
	KEYS,
	type Key,
	pitchClassName,
	prefersFlats,
	SCALES,
	type Scale,
	type ScaleNote,
	scaleNotes,
	TUNINGS,
	type Tuning
} from '../music/index';

/** 指板マーカーの表示: 両方 / ディグリー / 音名 */
export const LABEL_MODES = ['both', 'degree', 'name'] as const;
export type LabelMode = (typeof LABEL_MODES)[number];
export const FRET_COUNTS = [12, 15, 22, 24] as const;
/** カポを付けられる最大のフレット。最小のフレット数(12)より手前に収める */
export const MAX_CAPO = 11;

const STORAGE_KEY = 'scale:settings';

const isPitchClass = (value: unknown): value is number =>
	typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < 12;

const isCapo = (value: unknown): value is number =>
	typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MAX_CAPO;

const isOneOf = <T>(values: readonly T[], value: unknown): value is T =>
	values.includes(value as T);

export class Settings {
	key = $state<Key>('C');
	scaleId = $state(SCALES[0].id);
	tuning = $state([...TUNINGS[0].strings]);
	labelMode = $state<LabelMode>('both');
	frets = $state(15);
	/** カポを付けたフレット。0 はカポなし */
	capo = $state(0);

	readonly scale: Scale = $derived(SCALES.find((scale) => scale.id === this.scaleId) ?? SCALES[0]);
	readonly notes: ScaleNote[] = $derived(scaleNotes(this.key, this.scale));
	readonly noteNames: string[] = $derived.by(() => {
		const flat = prefersFlats(this.notes);
		return Array.from({ length: 12 }, (_, pitchClass) => pitchClassName(pitchClass, flat));
	});
	readonly preset: Tuning | undefined = $derived(findTuning(this.tuning));

	tune(string: number, pitchClass: number): void {
		// 範囲外への代入は配列に穴を作り、保存後の復元で tuning ごと捨てられてしまう
		if (!Number.isInteger(string) || string < 0 || string >= this.tuning.length) return;
		if (!isPitchClass(pitchClass)) return;
		this.tuning[string] = pitchClass;
	}

	applyPreset(id: string): void {
		const preset = TUNINGS.find((tuning) => tuning.id === id);
		if (preset) this.tuning = [...preset.strings];
	}

	restore(storage: Pick<Storage, 'getItem'>): void {
		let saved: Record<string, unknown>;
		try {
			// getItem 自体もプライベートモードなどで例外を投げることがある
			const parsed: unknown = JSON.parse(storage.getItem(STORAGE_KEY) ?? 'null');
			if (typeof parsed !== 'object' || parsed === null) return;
			saved = parsed as Record<string, unknown>;
		} catch {
			return;
		}

		const { key, scaleId, tuning, labelMode, frets, capo } = saved;
		if (isOneOf(KEYS, key)) this.key = key;
		if (SCALES.some((scale) => scale.id === scaleId)) this.scaleId = scaleId as string;
		if (Array.isArray(tuning) && tuning.length > 0 && tuning.every(isPitchClass)) {
			this.tuning = [...tuning];
		}
		if (isOneOf(LABEL_MODES, labelMode)) this.labelMode = labelMode;
		if (isOneOf(FRET_COUNTS, frets)) this.frets = frets;
		if (isCapo(capo)) this.capo = capo;
	}

	save(storage: Pick<Storage, 'setItem'>): void {
		// $effect から呼ばれる。try の外で全項目を読み、依存の追跡を setItem の成否と切り離す
		const json = JSON.stringify({
			key: this.key,
			scaleId: this.scaleId,
			tuning: this.tuning,
			labelMode: this.labelMode,
			frets: this.frets,
			capo: this.capo
		});
		try {
			storage.setItem(STORAGE_KEY, json);
		} catch {
			// 容量超過などで保存できなくても、表示は続けられる
		}
	}
}
