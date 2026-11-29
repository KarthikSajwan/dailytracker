// "Install app" support.
// Android/desktop Chromium fire `beforeinstallprompt`, which we keep so a button can
// show the native install dialog later. iOS has no such API: the only route is
// Share → Add to Home Screen, so there we show a hint instead.
import { useEffect, useState } from 'react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let deferred: BeforeInstallPromptEvent | null = null
let installed = false
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

// Registered at import time (from main.tsx) so an early event isn't missed.
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault() // keep Chrome's mini-infobar quiet; our button triggers the dialog
  deferred = e as BeforeInstallPromptEvent
  notify()
})
window.addEventListener('appinstalled', () => {
  deferred = null
  installed = true
  notify()
})

export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

const isIOS = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) // iPadOS reports as a Mac

export function useInstall() {
  const [, force] = useState(0)
  useEffect(() => {
    const l = () => force((n) => n + 1)
    listeners.add(l)
    return () => { listeners.delete(l) }
  }, [])

  const standalone = isStandalone() || installed
  return {
    /** Native install dialog available (Android Chrome, Samsung Internet, desktop Chrome/Edge). */
    canPrompt: !standalone && deferred != null,
    /** iPhone/iPad, not yet installed: show the Share → Add to Home Screen hint. */
    showIOSHint: !standalone && isIOS(),
    installed: standalone,
    async prompt() {
      if (!deferred) return
      const e = deferred
      deferred = null
      notify()
      await e.prompt()
      await e.userChoice
    },
  }
}
