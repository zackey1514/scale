<script lang="ts">
	import { Select } from 'bits-ui';

	type Props = {
		items: readonly { value: string; label: string }[];
		value: string;
		onValueChange: (value: string) => void;
		label: string;
		placeholder?: string;
		compact?: boolean;
	};

	let { items, value, onValueChange, label, placeholder = '', compact = false }: Props = $props();

	// Select.Value は items に無い値をそのまま表示してしまうので、ラベルは自前で引く
	const selectedLabel = $derived(items.find((item) => item.value === value)?.label);
</script>

<!-- 関数バインディングにして、Bits UI 側に値のコピーを持たせず親の状態だけを正とする -->
<Select.Root type="single" items={[...items]} bind:value={() => value, onValueChange}>
	<Select.Trigger
		aria-label={label}
		class={[
			'group inline-flex max-w-full items-center justify-between rounded-sm border border-line text-sm font-semibold text-ink outline-offset-2 outline-root focus-visible:outline-2',
			compact ? 'h-7 w-14 gap-1 px-1.5' : 'h-9 gap-2 px-2.5'
		]}
	>
		<span class={['truncate', selectedLabel === undefined && 'text-muted']}>
			{selectedLabel ?? placeholder}
		</span>
		<svg
			class="size-3 shrink-0 text-muted group-data-[state=open]:rotate-180"
			viewBox="0 0 12 12"
			fill="none"
			stroke="currentColor"
			stroke-width="1.5"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<path d="M2.5 4.5 6 8l3.5-3.5" />
		</svg>
	</Select.Trigger>
	<Select.Portal>
		<Select.Content
			sideOffset={4}
			align="start"
			collisionPadding={8}
			class="z-50 max-h-(--bits-select-content-available-height) min-w-(--bits-select-anchor-width) rounded-sm border border-line bg-paper text-ink shadow-md data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:transition-opacity motion-safe:duration-100"
		>
			<Select.Viewport class="p-1">
				{#each items as item (item.value)}
					<Select.Item
						value={item.value}
						label={item.label}
						class="flex h-8 cursor-default items-center gap-2 rounded-sm pr-3 pl-2 text-sm font-semibold whitespace-nowrap select-none data-highlighted:bg-ink data-highlighted:text-paper"
					>
						{#snippet children({ selected })}
							<svg
								class={['size-3 shrink-0', !selected && 'invisible']}
								viewBox="0 0 12 12"
								fill="none"
								stroke="currentColor"
								stroke-width="1.75"
								stroke-linecap="round"
								stroke-linejoin="round"
								aria-hidden="true"
							>
								<path d="M2 6.5 4.75 9 10 3" />
							</svg>
							{item.label}
						{/snippet}
					</Select.Item>
				{/each}
			</Select.Viewport>
		</Select.Content>
	</Select.Portal>
</Select.Root>
