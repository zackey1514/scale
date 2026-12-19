import {
	findTuning,
	keyName,
	pitchClass,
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
/** 並べられる指板の数の上限 */
export const MAX_BOARDS = 6;

const STORAGE_KEY = 'scale:settings';

const isPitchClass = (value: unknown): value is number =>
	typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < 12;

const isCapo = (value: unknown): value is number =>
	typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MAX_CAPO;

const isKeyName = (value: unknown): value is string =>
	typeof value === 'string' && /^[A-G][♯♭]?$/.test(value);

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null;

const isOneOf = <T>(values: readonly T[], value: unknown): value is T =>
	values.includes(value as T);

/** 指板1枚ぶんのキーとスケール。転調の前後を見比べるために複数並べる */
export class Board {
	/** 一覧の中で指板を見分けるための番号。保存はしない */
	readonly id: number;
	/** ルートのピッチクラス。♯ と ♭ のどちらで綴るかは持たず、スケールから keyName で決める */
	key = $state(0);
	scaleId = $state(SCALES[0].id);

	readonly scale: Scale = $derived(SCALES.find((scale) => scale.id === this.scaleId) ?? SCALES[0]);
	readonly keyName: string = $derived(keyName(this.key, this.scale));
	readonly notes: ScaleNote[] = $derived(scaleNotes(this.keyName, this.scale));
	readonly noteNames: string[] = $derived.by(() => {
		const flat = prefersFlats(this.notes);
		return Array.from({ length: 12 }, (_, pitchClass) => pitchClassName(pitchClass, flat));
	});

	constructor(id: number) {
		this.id = id;
	}
}

export class Settings {
	#nextBoardId = 0;
	/** キーとスケールは指板ごと。チューニングやカポなど楽器側の設定は全指板で共通 */
	boards = $state<Board[]>([this.#createBoard()]);
	tuning = $state([...TUNINGS[0].strings]);
	labelMode = $state<LabelMode>('both');
	frets = $state(15);
	/** カポを付けたフレット。0 はカポなし */
	capo = $state(0);

	readonly preset: Tuning | undefined = $derived(findTuning(this.tuning));
	readonly canAddBoard: boolean = $derived(this.boards.length < MAX_BOARDS);
	readonly canRemoveBoard: boolean = $derived(this.boards.length > 1);

	#createBoard(): Board {
		return new Board(this.#nextBoardId++);
	}

	/** 末尾の指板と同じキーとスケールで追加する。そこから転調先に変えていく想定 */
	addBoard(): void {
		if (!this.canAddBoard) return;
		const last = this.boards[this.boards.length - 1];
		const board = this.#createBoard();
		board.key = last.key;
		board.scaleId = last.scaleId;
		this.boards.push(board);
	}

	removeBoard(id: number): void {
		if (!this.canRemoveBoard) return;
		this.boards = this.boards.filter((board) => board.id !== id);
	}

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
			if (!isRecord(parsed)) return;
			saved = parsed;
		} catch {
			return;
		}

		const { boards, tuning, labelMode, frets, capo } = saved;
		// 指板が1枚だった頃の保存は key と scaleId を直下に持つので、全体を1枚ぶんとして読む
		const entries = (Array.isArray(boards) ? boards : [saved]).filter(isRecord);
		if (entries.length > 0) {
			this.boards = entries.slice(0, MAX_BOARDS).map((entry, index) => {
				const board = this.boards[index] ?? this.#createBoard();
				if (isPitchClass(entry.key)) board.key = entry.key;
				// キーを音名('E♭' など)で保存していた頃の値は、ピッチクラスに直して読む
				else if (isKeyName(entry.key)) board.key = pitchClass(entry.key);
				if (SCALES.some((scale) => scale.id === entry.scaleId)) {
					board.scaleId = entry.scaleId as string;
				}
				return board;
			});
		}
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
			boards: this.boards.map((board) => ({ key: board.key, scaleId: board.scaleId })),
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
