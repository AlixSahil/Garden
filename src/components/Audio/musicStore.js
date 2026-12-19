// Remembers the visitor's chosen song in this browser only (IndexedDB), so it plays again on
// the next visit without picking it again. Nothing is uploaded anywhere.
const DB = 'everbloom'
const STORE = 'music'

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function tx(mode, fn) {
  const db = await open()
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode)
    const r = fn(t.objectStore(STORE))
    t.oncomplete = () => resolve(r?.result)
    t.onerror = () => reject(t.error)
  })
}

export const saveSong = (file, name) => tx('readwrite', (s) => s.put({ blob: file, name }, 'song')).catch(() => {})
export const loadSong = () => tx('readonly', (s) => s.get('song')).catch(() => null)
export const clearSong = () => tx('readwrite', (s) => s.delete('song')).catch(() => {})
