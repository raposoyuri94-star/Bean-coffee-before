import { expect, test } from '@playwright/test'

test('chat answers with conversation context and retains failed drafts', async ({ page }) => {
  let calls = 0
  await page.route('**/api/website-chat', async route => {
    calls++
    if (calls === 1) {
      expect(route.request().postDataJSON().messages).toEqual([{ role: 'user', content: 'Qual é o horário?' }])
      await route.fulfill({ json: { reply: 'Segunda a sexta, 07:00–18:00.' } })
    } else {
      expect(route.request().postDataJSON().messages).toHaveLength(3)
      await route.fulfill({ status: 503, json: { error: 'Unavailable' } })
    }
  })
  await page.goto('./')
  await page.getByRole('button', { name: 'Fale com o Bean' }).click()
  const chat = page.getByRole('dialog', { name: 'À conversa com o Bean' })
  await chat.getByRole('button', { name: 'Qual é o horário?' }).click()
  await expect(chat.getByText('Segunda a sexta, 07:00–18:00.')).toBeVisible()
  await chat.getByLabel('A sua mensagem').fill('E ao domingo?')
  await chat.getByRole('button', { name: 'Enviar', exact: true }).click()
  await expect(chat.getByRole('alert')).toBeVisible()
  await expect(chat.getByLabel('A sua mensagem')).toHaveValue('E ao domingo?')
  await chat.getByRole('button', { name: 'Fechar conversa' }).click()
  await expect(chat).not.toBeVisible()
})
