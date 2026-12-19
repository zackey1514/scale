<script lang="ts">
	import { RadioGroup } from 'bits-ui';

	type Props = {
		options: readonly { value: string; label: string }[];
		value: string;
		onValueChange: (value: string) => void;
		label: string;
	};

	let { options, value, onValueChange, label }: Props = $props();
</script>

<!-- 関数バインディングにして、Bits UI 側に値のコピーを持たせず親の状態だけを正とする -->
<RadioGroup.Root
	bind:value={() => value, onValueChange}
	orientation="horizontal"
	aria-label={label}
	class="flex flex-wrap gap-1"
>
	{#each options as option (option.value)}
		<RadioGroup.Item
			value={option.value}
			class="inline-flex h-9 min-w-9 items-center justify-center rounded-sm border border-line px-2 text-sm font-semibold text-ink outline-offset-2 outline-root focus-visible:outline-2 data-[state=checked]:border-ink data-[state=checked]:bg-ink data-[state=checked]:text-paper"
		>
			{option.label}
		</RadioGroup.Item>
	{/each}
</RadioGroup.Root>
