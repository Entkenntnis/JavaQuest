import { hasHtwSession } from './state/user-data'

export const HTW_ORIGIN = 'https://hack.arrrg.de'

export function isEmbedded() {
  return window.parent !== window
}

export function startHtwBridge(onInit: (ids: number[]) => void) {
  const handler = (event: MessageEvent) => {
    if (event.origin !== HTW_ORIGIN) return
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
  window.parent.postMessage(
    { type: 'javaquest:ready', version: 1 },
    HTW_ORIGIN,
  )

  return () => window.removeEventListener('message', handler)
}

export function notifyHtwSolved(id: number) {
  if (!isEmbedded() || !hasHtwSession()) return

  window.parent.postMessage(
    { type: 'javaquest:solved', version: 1, id },
    HTW_ORIGIN,
  )
}
