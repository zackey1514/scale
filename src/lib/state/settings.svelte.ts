import {
	chordName,
	detectChords,
	findTuning,
	keyName,
	mod,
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

/** 押さえている位置。string は tuning の添字、fret は 0 が開放 */
export type HeldNote = { string: number; fret: number; pitchClass: number };
/** 判定したコード。notes は鳴っている構成音で、degree はコードのルートから数える */
export type NamedChord = { name: string; notes: ScaleNote[] };

/** 押さえた音を実音にするのに要る、楽器側の設定 */
type Instrument = {
	readonly tuning: readonly number[];
	readonly capo: number;
	readonly frets: number;
};

/** 指板1枚ぶんのキーとスケール。転調の前後を見比べるために複数並べる */
export class Board {
	/** 一覧の中で指板を見分けるための番号。保存はしない */
	readonly id: number;
	readonly #instrument: Instrument;
	/** ルートのピッチクラス。♯ と ♭ のどちらで綴るかは持たず、スケールから keyName で決める */
	key = $state(0);
	scaleId = $state(SCALES[0].id);
	/** コードを判定するために押さえた位置。弦(tuning の添字)ごとにフレットを1つ。保存はしない */
	fingering = $state<Record<number, number>>({});
	/** コードのルートのピッチクラス。null なら押さえた音から決める。保存はしない */
	chordRoot = $state<number | null>(null);

	readonly scale: Scale = $derived(SCALES.find((scale) => scale.id === this.scaleId) ?? SCALES[0]);
	readonly keyName: string = $derived(keyName(this.key, this.scale));
	readonly notes: ScaleNote[] = $derived(scaleNotes(this.keyName, this.scale));
	readonly noteNames: string[] = $derived.by(() => {
		const flat = prefersFlats(this.notes);
		return Array.from({ length: 12 }, (_, pitchClass) => pitchClassName(pitchClass, flat));
	});
	/** 12音の音名。スケールの構成音はスケールでの綴り(E♯ など)、それ以外は noteNames */
	readonly spelling: string[] = $derived.by(() => {
		const names = [...this.noteNames];
		for (const note of this.notes) names[note.pitchClass] = note.name;
		return names;
	});

	/** 鳴っている音。低音弦から順に並ぶ */
	readonly held: HeldNote[] = $derived.by(() => {
		const { tuning, capo, frets } = this.#instrument;
		return tuning.flatMap((open, string) => {
			const fret = this.fingering[string];
			// カポやフレット数を変えて鳴らせなくなった位置は、消さずに隠す。設定を戻せばまた出る
			if (fret === undefined || fret < capo || fret > frets) return [];
			return { string, fret, pitchClass: mod(open + fret, 12) };
		});
	});
	/** 押さえた音から判定したコード。先頭がいちばん有力で、残りは別の解釈 */
	readonly chords: NamedChord[] = $derived.by(() => {
		// チューニングは音の高さ(オクターブ)を持たないので、いちばん低い弦の音を最低音とみなす
		const sounding = this.held.map((note) => note.pitchClass);
		if (sounding.length === 0) return [];
		return detectChords(sounding, this.chordRoot ?? undefined).map((chord) => ({
			name: chordName(chord, this.spelling),
			// 指定したルートは、押さえていなくても構成音として出す
			notes: scaleNotes(this.spelling[chord.root], chord.type).filter(
				(note) => sounding.includes(note.pitchClass) || note.pitchClass === this.chordRoot
			)
		}));
	});

	/** 指板のマーカーに出す音名。スケール外の音は、判定したコードの構成音としての綴りに合わせる */
	readonly markerNames: string[] = $derived.by(() => {
		const names = [...this.spelling];
		const inScale = new Set(this.notes.map((note) => note.pitchClass));
		for (const note of this.chords[0]?.notes ?? []) {
			if (!inScale.has(note.pitchClass)) names[note.pitchClass] = note.name;
		}
		return names;
	});

	constructor(id: number, instrument: Instrument) {
		this.id = id;
		this.#instrument = instrument;
	}

	/** 押さえていなければ押さえ、同じ位置なら離す。同じ弦の別の位置を押さえていたら移す */
	toggleNote(string: number, fret: number): void {
		if (this.fingering[string] === fret) delete this.fingering[string];
		else this.fingering[string] = fret;
	}

	release(): void {
		this.fingering = {};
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
		return new Board(this.#nextBoardId++, this);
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
