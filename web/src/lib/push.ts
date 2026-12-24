/**
 * Alertas do mar no celular (Web Push): o navegador cria uma "inscrição" (endereço + chaves) que a API guarda e usa
 * para mandar a notificação. O service worker (public/sw.js) é quem mostra a notificação, mesmo com o site fechado.
 */

/** iPhone/iPad (o iPad novo se apresenta como Mac com tela de toque). */
export const isIos = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

/** Aberto pelo ícone da tela de início (como app), e não pelo navegador. */
export const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

/** O navegador sabe receber notificações. No iPhone isso só vale com o site instalado na tela de início. */
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

/** A chave pública vem em base64 "de URL"; o navegador quer os bytes. */
function keyBytes(base64Url: string) {
  const base64 = (base64Url + '='.repeat((4 - (base64Url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
}

async function registration() {
  return (await navigator.serviceWorker.getRegistration('/')) ?? navigator.serviceWorker.register('/sw.js')
}

/** A inscrição deste aparelho, se já ativou (null se não). */
export async function currentSubscription() {
  if (!pushSupported()) return null
  const reg = await navigator.serviceWorker.getRegistration('/')
  return (await reg?.pushManager.getSubscription()) ?? null
}

/** Pede permissão e cria a inscrição. Devolve null se a pessoa não permitiu. */
export async function subscribe(publicKey: string) {
  if ((await Notification.requestPermission()) !== 'granted') return null
  const reg = await registration()
  await navigator.serviceWorker.ready
  const existing = await reg.pushManager.getSubscription()
  return existing ?? reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) })
}

/** O que a API guarda: endereço e as duas chaves. */
export function subscriptionBody(sub: PushSubscription) {
  const json = sub.toJSON()
  return { endpoint: sub.endpoint, p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '' }
}
