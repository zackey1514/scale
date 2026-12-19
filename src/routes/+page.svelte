<script lang="ts">
	import { onMount } from 'svelte';
	import Fretboard from '#lib/components/Fretboard.svelte';
	import Picker from '#lib/components/Picker.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { KEYS, type Key, SCALES, TUNINGS } from '#lib/music/index.ts';
	import { FRET_COUNTS, type LabelMode, MAX_CAPO, Settings } from '#lib/state/settings.svelte.ts';

	const settings = new Settings();

	const keyOptions = KEYS.map((key) => ({ value: key, label: key }));
	const scaleOptions = SCALES.map((scale) => ({ value: scale.id, label: scale.name }));
	const tuningOptions = TUNINGS.map((tuning) => ({ value: tuning.id, label: tuning.name }));
	const fretOptions = FRET_COUNTS.map((count) => ({ value: String(count), label: String(count) }));
	const labelOptions: { value: LabelMode; label: string }[] = [
		{ value: 'both', label: '音名とディグリー' },
		{ value: 'degree', label: 'ディグリー' },
		{ value: 'name', label: '音名' }
	];
	const openNoteOptions = $derived(
		settings.noteNames.map((label, pitchClass) => ({ value: String(pitchClass), label }))
	);

	onMount(() => {
		// 保存は必ず復元の後に始める。先に走ると既定値で保存済みの設定を上書きしてしまう
		settings.restore(localStorage);
		return $effect.root(() => {
			$effect(() => settings.save(localStorage));
		});
	});
</script>

<svelte:head>
	<title>{settings.key} {settings.scale.name} | ギタースケール</title>
</svelte:head>

<main class="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-12">
	<h1 class="text-4xl leading-tight font-extrabold text-balance sm:text-6xl" style:font-stretch="125%">
		{settings.key}
		{settings.scale.name}
	</h1>

	<ol class="mt-5 flex flex-wrap gap-x-6 gap-y-3" aria-label="構成音">
		{#each settings.notes as note (note.degree)}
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
				value={settings.key}
				onValueChange={(value) => {
					settings.key = value as Key;
				}}
			/>
		</div>
		<div>
			<span class="mb-1.5 block text-sm text-muted">スケール</span>
			<Picker
				label="スケール"
				items={scaleOptions}
				value={settings.scaleId}
				onValueChange={(value) => {
					settings.scaleId = value;
				}}
			/>
		</div>
	</div>

	<section class="mt-10" aria-label="指板">
		<div class="mb-4 flex flex-wrap items-end gap-x-10 gap-y-4">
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

		<Fretboard
			tuning={settings.tuning}
			notes={settings.notes}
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
	</section>
</main>
