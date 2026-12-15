// tokenStore.js - keeps the JWT in localStorage so a reload stays logged in.
// localStorage can throw (private mode, blocked storage), so every access is guarded.
const KEY = 'reading-list-token'

export function getToken() {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(KEY, token)
    else localStorage.removeItem(KEY)
  } catch {
    // storage not available: the token only lives until the page is closed
  }
}
