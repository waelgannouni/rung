import { useSyncExternalStore } from 'react'

/** Hash routes keep the phone's back button working and need no server. */
const read = () => location.hash.replace(/^#\/?/, '') || 'today'
const subscribe = (l: () => void) => { addEventListener('hashchange', l); return () => removeEventListener('hashchange', l) }
export const useRoute = () => useSyncExternalStore(subscribe, read).split('/')
export const go = (path: string) => { location.hash = `#/${path}`; scrollTo(0, 0) }
export const swapTo = (path: string) => { location.replace(`#/${path}`); scrollTo(0, 0) }
