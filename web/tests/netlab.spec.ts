import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  ;(page as any)._errors = errors
})
test.afterEach(async ({ page }) => {
  expect((page as any)._errors, 'sin errores de JavaScript').toEqual([])
})

test('inicio: titular, secciones y enlace a la primera lección', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Aprender redes')
  await expect(page.getByRole('heading', { name: /Cada capa envuelve/ })).toBeAttached()
  await expect(page.getByRole('heading', { name: /Síntoma, hipótesis, prueba/ })).toBeAttached()
  await expect(page.locator('.ts-card')).toHaveCount(8)
  await page.getByRole('link', { name: 'Empezar por el primer ping' }).click()
  await expect(page).toHaveURL(/\/leccion\/que-es-una-red/)
})

test('lección: quiz con explicación y marcar completada actualiza el progreso', async ({ page }) => {
  await page.goto('/leccion/ipv4-mascara-gateway')
  await page.getByRole('button', { name: /^B\s*30$/ }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Correcto.' })).toBeVisible()
  await page.getByRole('button', { name: 'Marcar como completada' }).click()
  await expect(page.getByRole('button', { name: 'Lección completada' })).toBeDisabled()
  await page.goto('/ruta')
  await expect(page.locator('.lesson.done')).toHaveCount(1)
})

test('laboratorio de diagnóstico: la solución solo aparece tras registrar hipótesis', async ({ page }) => {
  await page.goto('/laboratorio/configuracion-incorrecta')
  await expect(page.getByText(/no sabe cómo devolver la respuesta/)).toHaveCount(0)
  await page.getByRole('button', { name: 'Ver pista 1' }).click()
  await expect(page.getByText('Comprueba IP, máscara y gateway de PC-A.')).toBeVisible()

  await page.getByLabel('Una ACL bloquea ICMP').check()
  await page.getByRole('button', { name: 'Registrar hipótesis' }).click()
  await expect(page.getByText('Esa hipótesis no explica toda la evidencia.')).toBeVisible()
  await page.getByRole('button', { name: 'Cambiar hipótesis' }).click()

  await page.getByLabel(/El servidor no tiene gateway/).check()
  await page.getByRole('button', { name: 'Registrar hipótesis' }).click()
  await expect(page.getByText(/no sabe cómo devolver la respuesta/)).toBeVisible()
  for (const box of await page.getByRole('checkbox').all()) await box.check()
  await expect(page.getByText('Verificado')).toBeVisible()
})

test('glosario: buscar filtra términos y la flashcard gira con teclado', async ({ page }) => {
  await page.goto('/glosario')
  await page.getByPlaceholder('ARP, gateway, VLAN…').fill('vlan')
  await expect(page.getByText(/^\d+ resultados$/)).toHaveText('1 resultados')
  const card = page.locator('.fc.front')
  await card.focus()
  await page.keyboard.press('Space')
  await expect(card).toHaveClass(/flipped/)
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.score dd').first()).toHaveText('1')
})

test('laboratorios: filtro por herramienta', async ({ page }) => {
  await page.goto('/laboratorios')
  await page.getByRole('button', { name: 'Wireshark' }).click()
  await expect(page.locator('.list .row')).toHaveCount(2)
})
