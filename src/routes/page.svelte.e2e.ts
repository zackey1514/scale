import { expect, test } from '@playwright/test';

test('最初は指板が1枚で、追加すると2枚になる', async ({ page }) => {
	// ハイドレーションの前に押すとボタンが反応しないので、スクリプトの読み込みが終わるまで待つ
	await page.goto('/', { waitUntil: 'networkidle' });
	const boards = page.getByRole('img', { name: /指板/ });
	await expect(page.getByRole('heading', { level: 2, name: 'C メジャー' })).toBeVisible();
	await expect(boards).toHaveCount(1);

	await page.getByRole('button', { name: '指板を追加' }).click();
	await expect(boards).toHaveCount(2);
});
