// Service worker do Sá Surf Waves: recebe os alertas do mar (Web Push) e mostra a notificação na tela,
// mesmo com o site fechado. Tocar na notificação abre o pico naquela hora (ou a lista de avisos).

self.addEventListener('push', (event) => {
  let data = { title: 'Sá Surf Waves', body: 'Novo alerta do mar.', url: '/notificacoes' }
  try {
    if (event.data) data = { ...data, ...event.data.json() }
  } catch {
    // mensagem sem JSON: fica o texto padrão
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/logo-sasurf-waves-512.png',
      badge: '/logo-sasurf-waves-256.png',
      tag: 'alerta-do-mar', // um alerta novo substitui o anterior em vez de empilhar
      data: { url: data.url },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url || '/', self.location.origin).href
  event.waitUntil(
    (async () => {
      const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const tab = open.find((c) => c.url.startsWith(self.location.origin))
      if (tab) {
        await tab.focus()
        return tab.navigate(url)
      }
      return self.clients.openWindow(url)
    })(),
  )
})
