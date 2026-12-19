<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ScaleNote } from '../music';

	type Props = {
		/** 開放弦のピッチクラス(0〜11)。低音弦→高音弦の順 */
		tuning: readonly number[];
		notes: readonly ScaleNote[];
		frets: number;
		labelMode: 'both' | 'degree' | 'name';
		/** カポを付けたフレット。0 はカポなし */
		capo: number;
		maxCapo: number;
		onCapoChange: (fret: number) => void;
		/** 各弦の行の左側に置く操作部品。index は tuning の添字、number は弦番号(最高音弦が 1) */
		stringControl: Snippet<[{ index: number; number: number; pitchClass: number }]>;
	};

	let { tuning, notes, frets, labelMode, capo, maxCapo, onCapoChange, stringControl }: Props =
		$props();

	const STRING_GAP = 38;
	const MIN_FRET_WIDTH = 40;
	/** ナットの左、開放弦のマーカーを置く列の幅 */
	const OPEN_COLUMN_WIDTH = 40;
	/** 最終フレットの右に残す指板の幅。SVG の右端でもある */
	const BOARD_TAIL = 8;
	const BOARD_RADIUS = 4;
	const NUT_WIDTH = 5;
	const STRING_OVERHANG = 12;
	const STRING_WIDTH_MIN = 1;
	const STRING_WIDTH_MAX = 2.5;
	const MARKER_RADIUS = 14;
	const CAPO_WIDTH = 16;
	/** 指板のすぐ下、カポのつまみを動かす行の高さ */
	const CAPO_ROW_HEIGHT = 28;
	const OPEN_MARKER_STROKE = 1.5;
	const INLAY_RADIUS = 4;
	const FRET_NUMBER_ROW_HEIGHT = 22;
	const FRET_NUMBER_SIZE = 11;
	const SINGLE_LABEL_SIZE = 13;
	const NAME_LABEL_SIZE = 11.5;
	const DEGREE_LABEL_SIZE = 8.5;
	/** 2行表示のとき、マーカーの中心から各行の中心までの距離 */
	const NAME_LABEL_OFFSET = -4.5;
	const DEGREE_LABEL_OFFSET = 6.5;

	const SINGLE_INLAY_FRETS = [3, 5, 7, 9, 15, 17, 19, 21];
	const DOUBLE_INLAY_FRETS = [12, 24];

	// SSR 時は 0 のままなので、最小幅で描かれる
	let availableWidth = $state(0);

	const fretWidth = $derived(
		Math.max(MIN_FRET_WIDTH, (availableWidth - OPEN_COLUMN_WIDTH - BOARD_TAIL) / frets)
	);
	const boardHeight = $derived(tuning.length * STRING_GAP);
	const boardWidth = $derived(frets * fretWidth + BOARD_TAIL);
	const svgWidth = $derived(OPEN_COLUMN_WIDTH + boardWidth);
	const svgHeight = $derived(boardHeight + CAPO_ROW_HEIGHT + FRET_NUMBER_ROW_HEIGHT);

	const fretNumbers = $derived(Array.from({ length: frets }, (_, i) => i + 1));

	const fretLineX = (fret: number) => OPEN_COLUMN_WIDTH + fret * fretWidth;
	const fretCenterX = (fret: number) =>
		fret === 0 ? (OPEN_COLUMN_WIDTH - NUT_WIDTH / 2) / 2 : fretLineX(fret - 0.5);

	// 画面上が1弦になるよう、tuning(低音弦→高音弦)を逆順に並べる
	const strings = $derived(
		tuning
			.map((pitchClass, index) => ({ index, pitchClass }))
			.reverse()
			.map((string, row) => ({
				...string,
				number: row + 1,
				y: row * STRING_GAP + STRING_GAP / 2,
				width:
					tuning.length > 1
						? STRING_WIDTH_MIN + ((STRING_WIDTH_MAX - STRING_WIDTH_MIN) * row) / (tuning.length - 1)
						: STRING_WIDTH_MIN
			}))
	);

	const capoLimit = $derived(Math.min(maxCapo, frets - 1));
	let draggingCapo = false;

	function moveCapo(fret: number) {
		const next = Math.min(capoLimit, Math.max(0, fret));
		if (next !== capo) onCapoChange(next);
	}

	// ナットより左はカポなし。それ以外は、押した位置を含むフレットに吸着させる
	function dragCapo(event: PointerEvent & { currentTarget: HTMLElement }) {
		const x = event.clientX - event.currentTarget.getBoundingClientRect().left;
		moveCapo(x < OPEN_COLUMN_WIDTH ? 0 : Math.ceil((x - OPEN_COLUMN_WIDTH) / fretWidth));
	}

	function startCapoDrag(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (event.button !== 0) return;
		// つまみから指が外れても追従するよう、行全体でポインターを捕まえる
		event.currentTarget.setPointerCapture(event.pointerId);
		draggingCapo = true;
		dragCapo(event);
	}

	function onCapoKeydown(event: KeyboardEvent) {
		const targets: Record<string, number> = {
			ArrowLeft: capo - 1,
			ArrowDown: capo - 1,
			ArrowRight: capo + 1,
			ArrowUp: capo + 1,
			Home: 0,
			End: capoLimit
		};
		const target = targets[event.key];
		if (target === undefined) return;
		event.preventDefault();
		moveCapo(target);
	}

	const noteByPitchClass = $derived(new Map(notes.map((note) => [note.pitchClass, note])));

	const markers = $derived(
		strings.flatMap((string) =>
			// カポより手前は押さえても鳴らないので描かない。カポの位置が開放弦の代わりになる
			[capo, ...fretNumbers.filter((fret) => fret > capo)].flatMap((fret) => {
				const note = noteByPitchClass.get((string.pitchClass + fret) % 12);
				if (!note) return [];
				const position =
					fret === 0 ? '開放' : fret === capo ? `${fret}フレット(カポ)` : `${fret}フレット`;
				return {
					key: `${string.index}:${fret}`,
					x: fretCenterX(fret),
					y: string.y,
					isOpen: fret === 0,
					note,
					title: `${string.number}弦 ${position} ${note.name}(${note.degree})`
				};
			})
		)
	);

	const inlays = $derived(
		[
			...SINGLE_INLAY_FRETS.map((fret) => ({ fret, offsets: [0] })),
			// 2点は中央から弦1本ぶん上下にずらし、弦と弦の間に置く
			...DOUBLE_INLAY_FRETS.map((fret) => ({ fret, offsets: [-STRING_GAP, STRING_GAP] }))
		]
			.filter(({ fret }) => fret <= frets)
			.sort((a, b) => a.fret - b.fret)
	);

	const label = $derived(
		`${tuning.length}弦・${frets}フレットの指板。${capo > 0 ? `カポ ${capo}フレット。` : ''}構成音: ${notes.map((note) => note.name).join(' ')}`
	);
</script>

<div class="flex items-start">
	<div class="flex shrink-0 flex-col">
		{#each strings as string (string.index)}
			<div class="flex items-center" style:height="{STRING_GAP}px">
				{@render stringControl({
					index: string.index,
					number: string.number,
					pitchClass: string.pitchClass
				})}
			</div>
		{/each}
		<div
			class="flex items-center justify-end pr-3 text-xs text-muted"
			style:height="{CAPO_ROW_HEIGHT}px"
		>
			カポ
		</div>
	</div>

	<div class="min-w-0 flex-1 overflow-x-auto" bind:clientWidth={availableWidth}>
		<div class="relative" style:width="{svgWidth}px">
			<svg
				class="block font-bold"
				width={svgWidth}
				height={svgHeight}
				viewBox="0 0 {svgWidth} {svgHeight}"
				role="img"
				aria-label={label}
			>
				<rect
					class="fill-board"
					x={OPEN_COLUMN_WIDTH}
					y="0"
					width={boardWidth}
					height={boardHeight}
					rx={BOARD_RADIUS}
				/>

				{#each inlays as inlay (inlay.fret)}
					{#each inlay.offsets as offset (offset)}
						<circle
							class="fill-pearl opacity-25"
							cx={fretCenterX(inlay.fret)}
							cy={boardHeight / 2 + offset}
							r={INLAY_RADIUS}
						/>
					{/each}
					<text
						class="fill-muted font-normal"
						x={fretCenterX(inlay.fret)}
						y={boardHeight + CAPO_ROW_HEIGHT + FRET_NUMBER_ROW_HEIGHT / 2}
						font-size={FRET_NUMBER_SIZE}
						text-anchor="middle"
						dominant-baseline="central"
					>
						{inlay.fret}
					</text>
				{/each}

				{#each fretNumbers as fret (fret)}
					<line
						class="stroke-fret"
						x1={fretLineX(fret)}
						y1="0"
						x2={fretLineX(fret)}
						y2={boardHeight}
						stroke-width="1.5"
					/>
				{/each}

				<line
					class="stroke-pearl"
					x1={OPEN_COLUMN_WIDTH}
					y1="0"
					x2={OPEN_COLUMN_WIDTH}
					y2={boardHeight}
					stroke-width={NUT_WIDTH}
				/>

				{#each strings as string (string.index)}
					<line
						class="stroke-fret"
						x1={OPEN_COLUMN_WIDTH - STRING_OVERHANG}
						y1={string.y}
						x2={svgWidth}
						y2={string.y}
						stroke-width={string.width}
					/>
				{/each}

				{#if capo > 0}
					<rect
						class="fill-fret"
						x={fretCenterX(capo) - CAPO_WIDTH / 2}
						y="0"
						width={CAPO_WIDTH}
						height={boardHeight}
						rx={CAPO_WIDTH / 2}
					>
						<title>カポ {capo}フレット</title>
					</rect>
				{/if}

				{#each markers as marker (marker.key)}
					{@const isRoot = marker.note.isRoot}
					<g
						class={isRoot ? 'fill-white' : marker.isOpen ? 'fill-ink' : 'fill-board'}
						text-anchor="middle"
						dominant-baseline="central"
					>
						<title>{marker.title}</title>
						{#if marker.isOpen && !isRoot}
							<!-- 線の外周を他のマーカーの半径に揃えるため、線幅の半分だけ内側に描く -->
							<circle
								class="fill-paper stroke-ink"
								cx={marker.x}
								cy={marker.y}
								r={MARKER_RADIUS - OPEN_MARKER_STROKE / 2}
								stroke-width={OPEN_MARKER_STROKE}
							/>
						{:else}
							<circle
								class={isRoot ? 'fill-root' : 'fill-pearl'}
								cx={marker.x}
								cy={marker.y}
								r={MARKER_RADIUS}
							/>
						{/if}
						{#if labelMode === 'both'}
							<text
								class="font-stretch-[78%]"
								x={marker.x}
								y={marker.y + NAME_LABEL_OFFSET}
								font-size={NAME_LABEL_SIZE}
							>
								{marker.note.name}
							</text>
							<text
								class="font-stretch-[78%]"
								x={marker.x}
								y={marker.y + DEGREE_LABEL_OFFSET}
								font-size={DEGREE_LABEL_SIZE}
							>
								{marker.note.degree}
							</text>
						{:else}
							<text
								class="font-stretch-[78%]"
								x={marker.x}
								y={marker.y}
								font-size={SINGLE_LABEL_SIZE}
							>
								{labelMode === 'name' ? marker.note.name : marker.note.degree}
							</text>
						{/if}
					</g>
				{/each}
			</svg>

			<div
				class="absolute left-0 w-full cursor-ew-resize touch-none select-none"
				style:top="{boardHeight}px"
				style:height="{CAPO_ROW_HEIGHT}px"
				role="presentation"
				onpointerdown={startCapoDrag}
				onpointermove={(event) => {
					if (draggingCapo) dragCapo(event);
				}}
				onpointerup={() => {
					draggingCapo = false;
				}}
				onpointercancel={() => {
					draggingCapo = false;
				}}
			>
				<div
					class="absolute top-1/2 h-px bg-line"
					style:left="{fretCenterX(0)}px"
					style:width="{fretCenterX(capoLimit) - fretCenterX(0)}px"
				></div>
				<div
					class="absolute top-1/2 h-4 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink outline-offset-2 outline-root focus-visible:outline-2"
					style:left="{fretCenterX(capo)}px"
					role="slider"
					tabindex="0"
					aria-label="カポの位置"
					aria-orientation="horizontal"
					aria-valuemin={0}
					aria-valuemax={capoLimit}
					aria-valuenow={capo}
					aria-valuetext={capo === 0 ? 'なし' : `${capo}フレット`}
					onkeydown={onCapoKeydown}
				></div>
			</div>
		</div>
	</div>
</div>
