import { useEffect, useState } from 'react'

let audio: AudioContext | null = null

/** iPhone only allows sound after a tap, so every tick wakes the audio up. */
export function unlockSound() {
  try {
    audio ??= new AudioContext()
    if (audio.state !== 'running') void audio.resume()
  } catch { /* no sound on this device */ }
}

export function beep(times = 3) {
  try { navigator.vibrate?.(Array(times).fill([160, 90]).flat()) } catch { /* not supported */ }
  if (!audio || audio.state !== 'running') return
  for (let i = 0; i < times; i++) {
    const t = audio.currentTime + i * 0.24
    const osc = audio.createOscillator()
    const gain = audio.createGain()
    osc.frequency.value = i === times - 1 ? 1175 : 880
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.5, t + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.17)
    osc.connect(gain).connect(audio.destination)
    osc.start(t)
    osc.stop(t + 0.18)
  }
}

/** Current time, refreshed while active and as soon as the app is visible again. */
export function useNow(active: boolean, every = 250): number {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!active) return
    const tick = () => setNow(Date.now())
    tick()
    const id = setInterval(tick, every)
    document.addEventListener('visibilitychange', tick)
    addEventListener('pageshow', tick)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick); removeEventListener('pageshow', tick) }
  }, [active, every])
  return now
}

/** Keeps the screen on where the browser allows it. Silent everywhere else. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let off = false
    const ask = async () => {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return
      try {
        const l = await navigator.wakeLock.request('screen')
        if (off) void l.release()
        else lock = l
      } catch { /* low battery or not allowed */ }
    }
    void ask()
    document.addEventListener('visibilitychange', ask)
    return () => { off = true; document.removeEventListener('visibilitychange', ask); void lock?.release() }
  }, [active])
}

export const formUrl = (name: string) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} exercise form`)}`
