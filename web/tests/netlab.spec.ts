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

test('laboratorio interactivo: predecir, diagnosticar, corregir y verificar', async ({ page }) => {
  await page.goto('/laboratorio/configuracion-incorrecta')
  const cli = page.locator('form.line input')
  const runChip = async (name: string) => {
    await page.getByRole('button', { name, exact: true }).first().click()
    await page.getByRole('button', { name: 'Saltar animación' }).click({ timeout: 1500 }).catch(() => {})
    await expect(cli).toBeEnabled()
  }

  await page.getByRole('button', { name: 'No', exact: true }).click()
  await expect(page.getByText('Predijiste:')).toBeVisible()

  await runChip('ping 192.168.20.10')
  await expect(page.getByRole('log')).toContainText('recibidos = 0')
  await expect(page.locator('.tr.icmp').first()).toBeVisible()

  await runChip('ipconfig')
  await page.getByRole('tab', { name: 'R1' }).click()
  await runChip('show ip interface brief')
  await expect(page.getByRole('log')).toContainText('192.168.20.1')

  // hipótesis equivocada primero, luego la correcta
  await page.getByRole('button', { name: 'Una ACL bloquea ICMP' }).click()
  await expect(page.getByText('Esa opción no explica toda la evidencia.')).toBeVisible()
  await page.getByRole('button', { name: /El servidor no tiene gateway/ }).click()

  await page.getByRole('button', { name: /^Server,/ }).click()
  await page.getByLabel('Puerta de enlace').fill('192.168.20.1')
  await page.getByRole('button', { name: 'Aplicar' }).click()
  await page.getByRole('button', { name: 'Cerrar panel' }).click()

  await page.getByRole('tab', { name: 'PC-A' }).click()
  await runChip('ping 192.168.20.10')
  await expect(page.getByRole('log')).toContainText('recibidos = 4')
  await expect(page.getByRole('heading', { name: 'Bien diagnosticado.' })).toBeVisible()
})

test('laboratorio DHCP: DORA en la captura y filtro', async ({ page }) => {
  await page.goto('/laboratorio/dhcp-wireshark')
  const cli = page.locator('form.line input')
  await cli.fill('ipconfig /renew')
  await cli.press('Enter')
  await page.getByRole('button', { name: 'Saltar animación' }).click({ timeout: 1500 }).catch(() => {})
  await expect(cli).toBeEnabled()
  await expect(page.locator('.tr.dhcp')).toHaveCount(4)
  await page.locator('#cap-filter').fill('tcp.flags.banana == 1')
  await expect(page.getByRole('alert')).toBeVisible()
  await page.locator('#cap-filter').fill('dhcp && eth.dst == ff:ff:ff:ff:ff:ff')
  await expect(page.locator('.tr.dhcp')).toHaveCount(4)
  await expect(page.getByRole('button', { name: /Cliente, 192\.168\.10\.100/ })).toBeAttached()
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
