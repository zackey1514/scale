<script lang="ts">
	import { RadioGroup } from 'bits-ui';

	type Props = {
		options: readonly { value: string; label: string }[];
		value: string;
		onValueChange: (value: string) => void;
		label: string;
	};

	let { options, value, onValueChange, label }: Props = $props();

	let scroller = $state<HTMLElement>();

	// 幅が足りず横スクロールになっているとき、選択中の項目が隠れないようにする。
	// scrollIntoView はページの縦スクロールまで動かすので、横位置だけ自分で合わせる
	$effect(() => {
		value;
		const item = scroller?.querySelector<HTMLElement>('[data-state="checked"]');
		if (!scroller || !item) return;
		const start = item.offsetLeft;
		const end = start + item.offsetWidth;
		if (start < scroller.scrollLeft) scroller.scrollLeft = start;
		else if (end > scroller.scrollLeft + scroller.clientWidth) {
			scroller.scrollLeft = end - scroller.clientWidth;
		}
	});
</script>

<!-- relative は、項目の offsetLeft をこの要素からの距離にするため -->
<div bind:this={scroller} class="relative max-w-full overflow-x-auto">
	<!-- 関数バインディングにして、Bits UI 側に値のコピーを持たせず親の状態だけを正とする -->
	<RadioGroup.Root
		bind:value={() => value, onValueChange}
		orientation="horizontal"
		aria-label={label}
		class="flex w-max gap-1"
	>
		{#each options as option (option.value)}
			<RadioGroup.Item
				value={option.value}
				class="inline-flex h-9 min-w-9 shrink-0 items-center justify-center rounded-sm border border-line px-2 text-sm font-semibold text-ink -outline-offset-2 outline-root focus-visible:outline-2 data-[state=checked]:border-ink data-[state=checked]:bg-ink data-[state=checked]:text-paper"
			>
				{option.label}
			</RadioGroup.Item>
		{/each}
	</RadioGroup.Root>
</div>
