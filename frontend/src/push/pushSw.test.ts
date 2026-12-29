import { expect, it, vi } from 'vitest'
import source from '../../public/push-sw.js?raw'

const handlers: Record<string, (event: unknown) => void> = {}
const showNotification = vi.fn()
const self = {
  addEventListener: (name: string, handler: (event: unknown) => void) => { handlers[name] = handler },
  registration: { scope: 'https://example.com/prepper/', showNotification },
}
new Function('self', source)(self)

it.each([
  [{ type: 'CHECK_DUE', count: 23, language: 'sv' }, 'Dags att kolla förrådet', '23 varor behöver ses över.', 'check'],
  [{ type: 'EXPIRING', count: 1, names: ['Majs'], language: 'sv' }, 'En vara går snart ut', 'Majs', 'supplies'],
  [{ type: 'EXPIRING', count: 3, names: ['Majs', 'Ris', 'Ärtor'], language: 'sv' }, '3 varor går snart ut', 'Majs, Ris och Ärtor', 'supplies'],
  [{ type: 'EXPIRING', count: 5, names: ['Corn', 'Rice', 'Peas'], language: 'en' }, '5 items expire soon', 'Corn, Rice, Peas…', 'supplies'],
  [{ type: 'BACKUP_LATE', count: 2, language: 'sv' }, 'Säkerhetskopieringen har slutat fungera', 'Den senaste kopian är 2 dagar gammal.', 'people'],
  [{ type: 'TEST', language: 'en' }, 'Reminders are on', 'This is what they look like.', 'check'],
])('shows %j', (message, title, body, page) => {
  handlers.push({ data: { json: () => message }, waitUntil: () => {} })
  expect(showNotification).toHaveBeenLastCalledWith(title, expect.objectContaining({
    body, data: { url: `https://example.com/prepper/${page}` },
  }))
})
