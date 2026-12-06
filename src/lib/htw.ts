import { hasHtwSession } from './state/user-data'
import type { HtwAttemptKind } from './state/types'

export function isEmbedded() {
  return window.parent !== window
}

export function startHtwBridge(onInit: (ids: number[]) => void) {
  const handler = (event: MessageEvent) => {
    if (event.source !== window.parent) return

    const data = event.data
    if (!data || data.version !== 1) return

    if (data.type === 'htw:init') {
      const ids = Array.isArray(data.solved)
        ? data.solved.filter(
            (id: unknown): id is number =>
              typeof id === 'number' && Number.isInteger(id) && id > 0,
          )
        : []
      onInit(ids)
    }
  }

  window.addEventListener('message', handler)
  window.parent.postMessage({ type: 'javaquest:ready', version: 1 }, '*')

  return () => window.removeEventListener('message', handler)
}

export function notifyHtwSolved(id: number) {
  if (!isEmbedded() || !hasHtwSession()) return

  window.parent.postMessage({ type: 'javaquest:solved', version: 1, id }, '*')
}

export function notifyHtwAttempt(
  id: number,
  kind: HtwAttemptKind,
  passed: number,
  total: number,
) {
  if (!isEmbedded() || !hasHtwSession()) return

  window.parent.postMessage(
    { type: 'javaquest:attempt', version: 1, id, kind, passed, total },
    '*',
  )
}
