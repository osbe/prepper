import { getPushKey, sendTestPush, subscribeToPush, unsubscribeFromPush } from '../api/push'

/**
 * - `install`: an iPhone or iPad only allows notifications for apps on the home screen
 * - `denied`: the user has said no, and only the settings of the browser can change that
 */
export type PushState = 'unsupported' | 'install' | 'denied' | 'off' | 'on'

const isSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

// An iPad says that it is a Mac, but a Mac has no touch screen
const isApplePhone = () =>
  /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches

// Not `ready`, which waits forever when there is no service worker
const registration = () => navigator.serviceWorker.getRegistration()

const subscription = async () => (await registration())?.pushManager.getSubscription()

export async function getPushState(): Promise<PushState> {
  if (isApplePhone() && !isInstalled()) return 'install'
  if (!isSupported() || !(await registration())) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  return (await subscription()) && Notification.permission === 'granted' ? 'on' : 'off'
}

async function register(sub: PushSubscription, language: string) {
  const { endpoint, keys } = sub.toJSON()
  await subscribeToPush({ endpoint: endpoint!, p256dh: keys!.p256dh, auth: keys!.auth, language })
}

export async function turnOnPush(language: string): Promise<PushState> {
  // Must come first: browsers only ask right after a tap
  if ((await Notification.requestPermission()) !== 'granted') return getPushState()
  // One left from before may belong to another key
  await (await subscription())?.unsubscribe()
  const sub = await (await registration())!.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: await getPushKey(),
  })
  try {
    await register(sub, language)
  } catch (e) {
    await sub.unsubscribe()
    throw e
  }
  return 'on'
}

export async function turnOffPush(): Promise<PushState> {
  if (!isSupported()) return 'unsupported'
  const sub = await subscription()
  if (sub) {
    await unsubscribeFromPush(sub.endpoint)
    await sub.unsubscribe()
  }
  return 'off'
}

export async function testPush() {
  const sub = await subscription()
  if (sub) await sendTestPush(sub.endpoint)
}

/** At every start and login: the server forgets a phone that is logged out from elsewhere, the language may have changed, or the browser may have given out a new address. */
export async function refreshPush(language: string) {
  if (!isSupported()) return
  const sub = await subscription()
  if (sub) await register(sub, language)
}
