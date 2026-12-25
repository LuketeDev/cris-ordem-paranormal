import { expect, test } from '@playwright/test'

const password = 'ReleaseTest-Password-42'

async function register(page: import('@playwright/test').Page, email: string) {
  await page.goto('/cadastro')
  await page.getByLabel('E-mail').fill(email)
  await page.locator('#auth-password').fill(password)
  await page.locator('#auth-confirmation').fill(password)
  await page.getByRole('button', { name: 'Criar conta' }).click()
  await expect(page).toHaveURL(/\/agentes$/)
}

test('login, character creation, authenticated read-only sharing and revocation', async ({ page, browser }) => {
  const ownerEmail = `owner-${Date.now()}@example.test`
  const visitorEmail = `visitor-${Date.now()}@example.test`

  await register(page, ownerEmail)
  const ownerContext = await browser.newContext()
  const ownerPage = await ownerContext.newPage()
  await ownerPage.goto('/login')
  await ownerPage.getByLabel('E-mail').fill(ownerEmail)
  await ownerPage.locator('#auth-password').fill(password)
  await ownerPage.getByRole('button', { name: 'Entrar' }).click()
  await expect(ownerPage).toHaveURL(/\/agentes$/)
  await page.close()

  await ownerPage.getByRole('button', { name: 'Novo Agente' }).click()
  await ownerPage.getByRole('button', { name: /Continuar/ }).click()
  const origin = ownerPage.locator('details').filter({ hasText: 'Acadêmico' })
  await origin.getByRole('button', { name: 'Escolher' }).click()
  await ownerPage.getByRole('button', { name: /Classe/ }).click()
  await ownerPage.getByRole('button', { name: 'Especialista' }).click()
  await ownerPage.getByLabel('Nome do agente').fill('Agente de release')
  await ownerPage.getByLabel('Nome do jogador').fill('Conta proprietária')
  await ownerPage.getByRole('button', { name: /Criar Agente/i }).click()
  await expect(ownerPage.getByText('Agente de release')).toBeVisible()
  await ownerPage.getByRole('button', { name: 'Abrir ficha' }).click()
  await expect(ownerPage.getByLabel('Nome do agente')).toHaveValue('Agente de release')
  await ownerPage.getByRole('button', { name: 'Compartilhar por link' }).click()
  const shareInput = ownerPage.getByLabel('Link de compartilhamento')
  await expect(shareInput).toBeVisible()
  const shareUrl = await shareInput.inputValue()

  const visitorContext = await browser.newContext()
  const visitorPage = await visitorContext.newPage()
  await visitorPage.goto(shareUrl)
  await expect(visitorPage).toHaveURL(/\/login\?redirect=/)
  expect(new URL(visitorPage.url()).searchParams.get('redirect')).toBe(new URL(shareUrl).pathname)
  await register(visitorPage, visitorEmail)
  await visitorPage.goto(shareUrl)
  await expect(visitorPage.getByLabel('Nome do agente')).toHaveValue('Agente de release')
  await expect(visitorPage.getByText('Visualização somente leitura')).toBeVisible()
  await expect(visitorPage.getByTestId('save-agent')).toHaveCount(0)
  await expect(visitorPage.getByTestId('export-agent-json')).toHaveCount(0)
  await expect(visitorPage.getByLabel('Classe')).toBeDisabled()
  await expect(visitorPage.getByLabel('Nome do agente')).toHaveAttribute('readonly', '')
  await visitorPage.setViewportSize({ width: 390, height: 844 })
  const mobileLayout = await visitorPage.evaluate(() => ({
    viewport: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    overflow: [...document.body.querySelectorAll<HTMLElement>('*')]
      .filter((element) => element.getBoundingClientRect().right > window.innerWidth + 1)
      .slice(0, 8)
      .map((element) => ({ tag: element.tagName, label: element.getAttribute('aria-label'), className: element.className, right: Math.round(element.getBoundingClientRect().right) })),
  }))
  expect(mobileLayout.documentWidth, JSON.stringify(mobileLayout.overflow)).toBeLessThanOrEqual(mobileLayout.viewport)

  await ownerPage.getByRole('button', { name: 'Revogar link' }).click()
  await visitorPage.reload()
  await expect(visitorPage.getByText(/inválido, foi revogado ou a ficha está privada/i)).toBeVisible()
  await visitorContext.close()
  await ownerContext.close()
})
