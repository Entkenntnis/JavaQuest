import type { USER_DATA_ALWAYS_KEEP_COMPATIBLE } from './types'

const LOCALSTORAGE_KEY = 'javaquest_user_data'
const HTW_SESSION_KEY = 'javaquest_htw_progress'

function getDefaultData(): USER_DATA_ALWAYS_KEEP_COMPATIBLE {
  return { solved: [] }
}

export function hasHtwSession() {
  return sessionStorage.getItem(HTW_SESSION_KEY) !== null
}

export function beginHtwSession() {
  if (!hasHtwSession()) {
    sessionStorage.setItem(HTW_SESSION_KEY, JSON.stringify(getDefaultData()))
  }
}

export function getUserData(): USER_DATA_ALWAYS_KEEP_COMPATIBLE {
  const storage = hasHtwSession() ? sessionStorage : localStorage
  const key = hasHtwSession() ? HTW_SESSION_KEY : LOCALSTORAGE_KEY
  const raw = storage.getItem(key)
  if (!raw) {
    return getDefaultData()
  }
  return JSON.parse(raw)
}

export function setUserData(data: USER_DATA_ALWAYS_KEEP_COMPATIBLE) {
  const storage = hasHtwSession() ? sessionStorage : localStorage
  const key = hasHtwSession() ? HTW_SESSION_KEY : LOCALSTORAGE_KEY
  storage.setItem(key, JSON.stringify(data))
}

export function clearUserData() {
  const storage = hasHtwSession() ? sessionStorage : localStorage
  const key = hasHtwSession() ? HTW_SESSION_KEY : LOCALSTORAGE_KEY
  storage.removeItem(key)
}
