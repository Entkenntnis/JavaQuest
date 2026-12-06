import { questsData } from '../content/quests'
import { submitEvent } from '../events/submit'
import type { Core } from '../state/core'
import { beginHtwSession } from '../state/user-data'

export async function navigate(core: Core, url: string) {
  history.pushState(null, '', url)

  // push state is not triggering hash change event, so hydrate manually
  await hydrate(core)
}

export async function hydrate(core: Core) {
  const path = window.location.pathname

  console.log(`-> hydrate path:${path}`)

  core.reset()

  if (path == '/htw') {
    if (window.parent === window) {
      // not embedded: behave like a normal visit
      await navigate(core, '/')
      return
    }

    beginHtwSession()
    // stay empty until htw:init arrives, then navigate to '/'
    return
  }

  if (path.startsWith('/quest-')) {
    const id = parseInt(path.substring(7))
    const data = questsData[id]
    if (data) {
      submitEvent('pageview', path)
      core.mutateWs((ws) => {
        ws.page = 'quest'
        ws.quest.id = id
      })
      return
    }
  }

  if (path == '/suite') {
    core.mutateWs((ws) => {
      ws.page = 'suite'
    })
    return
  }

  if (path == '/test') {
    core.mutateWs((ws) => {
      ws.page = 'test'
    })
    return
  }

  if (path == '/') {
    submitEvent('pageview', '/')
    core.mutateWs((ws) => {
      ws.page = 'overview'
    })
    return
  }

  // Fallback to Overview
  await navigate(core, '/')
}
