// Part of the service worker: shows the reminders that the server sends. See PushMessage in the backend.
// The app's translations are not available here.
const TEXTS = {
  sv: {
    CHECK_DUE: ({ count }) => ({
      title: 'Dags att kolla förrådet',
      body: count === 1 ? 'En vara behöver ses över.' : `${count} varor behöver ses över.`,
    }),
    EXPIRING: ({ count, names }) => ({
      title: count === 1 ? 'En vara går snart ut' : `${count} varor går snart ut`,
      body: list(names, count, 'och'),
    }),
    BACKUP_LATE: ({ count }) => ({
      title: 'Säkerhetskopieringen har slutat fungera',
      body: `Den senaste kopian är ${count} dagar gammal.`,
    }),
    TEST: () => ({ title: 'Påminnelser är på', body: 'Så här ser de ut.' }),
  },
  en: {
    CHECK_DUE: ({ count }) => ({
      title: 'Time to check the supplies',
      body: count === 1 ? 'One item needs a look.' : `${count} items need a look.`,
    }),
    EXPIRING: ({ count, names }) => ({
      title: count === 1 ? 'One item expires soon' : `${count} items expire soon`,
      body: list(names, count, 'and'),
    }),
    BACKUP_LATE: ({ count }) => ({
      title: 'The backups have stopped working',
      body: `The latest one is ${count} days old.`,
    }),
    TEST: () => ({ title: 'Reminders are on', body: 'This is what they look like.' }),
  },
}

const PAGES = { CHECK_DUE: 'check', EXPIRING: 'supplies', BACKUP_LATE: 'people', TEST: 'check' }

function list(names, count, and) {
  if (count > names.length) return `${names.join(', ')}…`
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} ${and} ${names.at(-1)}`
}

self.addEventListener('push', (event) => {
  const message = event.data.json()
  const { title, body } = TEXTS[message.language][message.type](message)
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      lang: message.language,
      tag: message.type,
      icon: 'pwa-192x192.png',
      data: { url: new URL(PAGES[message.type], self.registration.scope).href },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const { url } = event.notification.data
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(async (windows) => {
      const open = windows.find((w) => w.url.startsWith(self.registration.scope))
      if (!open) return self.clients.openWindow(url)
      await open.focus()
      return open.navigate(url)
    }),
  )
})
