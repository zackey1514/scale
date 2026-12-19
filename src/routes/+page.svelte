<script lang="ts">
	import { onMount } from 'svelte';
	import Fretboard from '#lib/components/Fretboard.svelte';
	import Picker from '#lib/components/Picker.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { KEY_LABELS, SCALES, TUNINGS } from '#lib/music/index.ts';
	import { FRET_COUNTS, type LabelMode, MAX_CAPO, Settings } from '#lib/state/settings.svelte.ts';

	const settings = new Settings();

	const keyOptions = KEY_LABELS.map((label, pitchClass) => ({ value: String(pitchClass), label }));
	const AUTO_ROOT = 'auto';
	const scaleOptions = SCALES.map((scale) => ({ value: scale.id, label: scale.name }));
	const tuningOptions = TUNINGS.map((tuning) => ({ value: tuning.id, label: tuning.name }));
	const fretOptions = FRET_COUNTS.map((count) => ({ value: String(count), label: String(count) }));
	const labelOptions: { value: LabelMode; label: string }[] = [
		{ value: 'both', label: '音名とディグリー' },
		{ value: 'degree', label: 'ディグリー' },
		{ value: 'name', label: '音名' }
	];
	const buttonClass =
		'inline-flex h-9 shrink-0 items-center rounded-sm border border-line px-2.5 text-sm font-semibold text-ink outline-offset-2 outline-root focus-visible:outline-2';

	onMount(() => {
		// 保存は必ず復元の後に始める。先に走ると既定値で保存済みの設定を上書きしてしまう
		settings.restore(localStorage);
		return $effect.root(() => {
			$effect(() => settings.save(localStorage));
		});
	});
</script>

<svelte:head>
	<title>
		{settings.boards.map((board) => `${board.keyName} ${board.scale.name}`).join(' → ')} | ギタースケール
	</title>
</svelte:head>

<main class="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-12">
	<h1 class="sr-only">ギタースケール</h1>

	{#each settings.boards as board, position (board.id)}
		{@const headingId = `board-${board.id}`}
		{@const openNoteOptions = board.noteNames.map((label, pitchClass) => ({
			value: String(pitchClass),
			label
		}))}
		<section
			class={[position > 0 && 'mt-14 border-t border-line pt-10']}
			aria-labelledby={headingId}
		>
			<div class="flex items-start justify-between gap-4">
				<h2
					id={headingId}
					class="text-4xl leading-tight font-extrabold text-balance sm:text-6xl"
					style:font-stretch="125%"
				>
					{board.keyName}
					{board.scale.name}
				</h2>
				{#if settings.canRemoveBoard}
					<button
						type="button"
						class={[buttonClass, 'mt-1.5 sm:mt-4']}
						aria-label="{board.keyName} {board.scale.name} の指板を削除"
						onclick={() => settings.removeBoard(board.id)}
					>
						削除
					</button>
				{/if}
			</div>

			<ol class="mt-5 flex flex-wrap gap-x-6 gap-y-3" aria-label="構成音">
				{#each board.notes as note (note.degree)}
					<li class="flex flex-col">
						<span class="text-sm text-muted">{note.degree}</span>
						<span class={['text-2xl font-bold', note.isRoot && 'text-root']}>{note.name}</span>
					</li>
				{/each}
			</ol>

			<div class="mt-10 flex flex-wrap gap-x-10 gap-y-5">
				<div class="max-w-full">
					<span class="mb-1.5 block text-sm text-muted">キー</span>
					<Segmented
						label="キー"
						options={keyOptions}
						value={String(board.key)}
						onValueChange={(value) => {
							board.key = Number(value);
						}}
					/>
				</div>
				<div>
					<span class="mb-1.5 block text-sm text-muted">スケール</span>
					<Picker
						label="スケール"
						items={scaleOptions}
						value={board.scaleId}
						onValueChange={(value) => {
							board.scaleId = value;
						}}
					/>
				</div>
			</div>

			<div class="mt-8">
				<Fretboard
					tuning={settings.tuning}
					notes={board.notes}
					noteNames={board.markerNames}
					held={board.held}
					onToggle={(string, fret) => board.toggleNote(string, fret)}
					frets={settings.frets}
					labelMode={settings.labelMode}
					capo={settings.capo}
					maxCapo={MAX_CAPO}
					onCapoChange={(fret) => {
						settings.capo = fret;
					}}
				>
					{#snippet stringControl({ index, number, pitchClass })}
						<div class="flex items-center gap-2 pr-3">
							<span class="w-7 text-right text-xs text-muted tabular-nums">{number}弦</span>
							<Picker
								compact
								label="{number}弦の開放音"
								items={openNoteOptions}
								value={String(pitchClass)}
								onValueChange={(value) => settings.tune(index, Number(value))}
							/>
						</div>
					{/snippet}
				</Fretboard>
			</div>

			<div class="mt-6 min-h-18" aria-live="polite">
				{#if board.held.length === 0}
					<p class="text-sm text-muted">
						指板を押して音を選ぶと、コードを判定します。選べるのは弦ごとに1か所です。
					</p>
				{:else}
					{@const [chord, ...others] = board.chords}
					{@const rootOptions = [
						{ value: AUTO_ROOT, label: '自動' },
						...board.spelling.map((label, pitchClass) => ({ value: String(pitchClass), label }))
					]}
					<div class="flex flex-wrap items-end gap-x-10 gap-y-4">
						<div>
							<span class="mb-1.5 block text-sm text-muted">ルート</span>
							<Picker
								label="コードのルート"
								items={rootOptions}
								value={board.chordRoot === null ? AUTO_ROOT : String(board.chordRoot)}
								onValueChange={(value) => {
									board.chordRoot = value === AUTO_ROOT ? null : Number(value);
								}}
							/>
						</div>
						<div class="flex flex-col">
							<span class="text-sm text-muted">コード</span>
							<span class="text-4xl leading-tight font-extrabold" style:font-stretch="125%">
								{chord?.name ?? '—'}
							</span>
						</div>
						{#if chord}
							<ol class="flex flex-wrap gap-x-5 gap-y-2" aria-label="コードの構成音">
								{#each chord.notes as note (note.degree)}
									<li class="flex flex-col">
										<span class="text-sm text-muted">{note.degree}</span>
										<span class={['text-xl font-bold', note.isRoot && 'text-root']}>{note.name}</span>
									</li>
								{/each}
							</ol>
						{:else}
							<p class="pb-1 text-sm text-muted">
								{board.chordRoot === null && board.held.length < 2
									? '2音以上選ぶと判定します。'
									: '当てはまるコードが見つかりません。'}
							</p>
						{/if}
						{#if others.length > 0}
							<div class="flex flex-col">
								<span class="text-sm text-muted">別の解釈</span>
								<span class="text-xl font-bold">{others.map((other) => other.name).join('、')}</span>
							</div>
						{/if}
						<button type="button" class={buttonClass} onclick={() => board.release()}>
							選択を解除
						</button>
					</div>
				{/if}
			</div>
		</section>
	{/each}

	{#if settings.canAddBoard}
		<div class="mt-10">
			<button type="button" class={buttonClass} onclick={() => settings.addBoard()}>
				＋ 指板を追加
			</button>
			<p class="mt-1.5 text-sm text-muted">転調の前後など、別のキーやスケールを並べて見比べられます。</p>
		</div>
	{/if}

	<section class="mt-14 border-t border-line pt-8" aria-labelledby="shared-settings">
		<h2 id="shared-settings" class="text-sm text-muted">すべての指板に共通の設定</h2>
		<div class="mt-4 flex flex-wrap items-end gap-x-10 gap-y-4">
			<div>
				<span class="mb-1.5 block text-sm text-muted">チューニング</span>
				<Picker
					label="チューニング"
					items={tuningOptions}
					value={settings.preset?.id ?? ''}
					placeholder="カスタム"
					onValueChange={(value) => settings.applyPreset(value)}
				/>
			</div>
			<div class="max-w-full">
				<span class="mb-1.5 block text-sm text-muted">マーカーの表示</span>
				<Segmented
					label="マーカーの表示"
					options={labelOptions}
					value={settings.labelMode}
					onValueChange={(value) => {
						settings.labelMode = value as LabelMode;
					}}
				/>
			</div>
			<div class="max-w-full">
				<span class="mb-1.5 block text-sm text-muted">フレット数</span>
				<Segmented
					label="フレット数"
					options={fretOptions}
					value={String(settings.frets)}
					onValueChange={(value) => {
						settings.frets = Number(value);
					}}
				/>
			</div>
		</div>
	</section>
</main>
