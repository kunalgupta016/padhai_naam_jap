export function isNotificationSupported() {
  return typeof window !== 'undefined' && 'Notification' in window
}

export function getNotificationPermission() {
  return isNotificationSupported() ? Notification.permission : 'unsupported'
}

export async function requestNotificationPermission() {
  if (!isNotificationSupported()) return 'unsupported'
  try {
    const result = await Notification.requestPermission()
    return result || getNotificationPermission()
  } catch {
    return getNotificationPermission()
  }
}

export async function sendNityaNotification({ title, body, tag } = {}) {
  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return false
  }

  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration()
      if (registration) {
        const readyReg = await navigator.serviceWorker.ready
        if (readyReg && typeof readyReg.showNotification === 'function') {
          await readyReg.showNotification(title, {
            body,
            icon: '/icon.svg',
            badge: '/icon.svg',
            tag,
            renotify: true,
          })
          return true
        }
      }
    }

    new Notification(title, {
      body,
      icon: '/icon.svg',
      tag,
    })
    return true
  } catch {
    return false
  }
}
