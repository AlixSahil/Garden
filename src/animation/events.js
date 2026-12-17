// Tiny event bus for cues (audio stingers, UI) fired from the cinematic timeline.
const listeners = new Map()
export function on(name, fn) {
  if (!listeners.has(name)) listeners.set(name, new Set())
  listeners.get(name).add(fn)
  return () => listeners.get(name)?.delete(fn)
}
export function emit(name, payload) {
  listeners.get(name)?.forEach((fn) => fn(payload))
}
