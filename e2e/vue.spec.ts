import { expect, test } from '@playwright/test'

test('opens the real login screen', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible()
  await expect(page.getByLabel('E-mail')).toBeVisible()
  await expect(page.getByRole('link', { name: /Cadastre-se/ })).toBeVisible()
})
