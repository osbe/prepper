import client from './client'

export interface PushSubscriptionPayload {
  endpoint: string
  p256dh: string
  auth: string
  language: string
}

export const getPushKey = () => client.get<{ publicKey: string }>('/push/key').then((r) => r.data.publicKey)

export const subscribeToPush = (payload: PushSubscriptionPayload) => client.post('/push/subscribe', payload)

export const unsubscribeFromPush = (endpoint: string) => client.post('/push/unsubscribe', { endpoint })

export const sendTestPush = (endpoint: string) => client.post('/push/test', { endpoint })
