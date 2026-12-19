// EVERBLOOM soundscape — fully synthesised with the Web Audio API (no samples, no
// copyrighted music): breathing wind, birdsong by day, crickets by night, a slowly
// evolving ambient pad, and pentatonic chimes that punctuate the story.

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12)
// D major pentatonic & lydian colours
const CHORDS = [
  [50, 57, 62, 64, 69], // Dadd9
  [47, 54, 59, 62, 66], // Bm7
  [43, 50, 57, 61, 66], // Gmaj7#11
  [45, 52, 57, 59, 64], // Asus2
]
const PENTA = [74, 76, 78, 81, 83, 86, 88, 90, 93]

class AudioEngine {
  constructor() {
    this.ctx = null
    this.started = false
    this.muted = false
    this.day = 1
    this.night = 0
    this.chordIndex = 0
    // optional background music the visitor or site owner supplies (never bundled with the app)
    this.music = null // HTMLAudioElement
    this.musicUrl = null
    this.musicVolume = 0.85
  }

  start() {
    if (this.started) {
      this.ctx?.resume()
      return
    }
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    const ctx = (this.ctx = new AC())
    this.started = true
    this.master = ctx.createGain()
    this.master.gain.value = 0
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -18
    comp.ratio.value = 3
    this.master.connect(comp).connect(ctx.destination)

    // reverb
    this.reverb = ctx.createConvolver()
    this.reverb.buffer = this.impulse(4.2, 2.6)
    this.reverbGain = ctx.createGain()
    this.reverbGain.gain.value = 0.55
    this.reverb.connect(this.reverbGain).connect(this.master)

    this.buildWind()
    this.buildPad()
    this.buildCrickets()
    this.master.gain.setTargetAtTime(this.ambienceLevel(), ctx.currentTime, 1.5)
    if (this.musicUrl) this.playMusic()
    this.timer = setInterval(() => this.tick(), 120)
    this.nextChord = ctx.currentTime + 0.2
    this.nextBird = ctx.currentTime + 2
    this.nextChime = ctx.currentTime + 4
  }

  impulse(seconds, decay) {
    const ctx = this.ctx
    const len = Math.floor(ctx.sampleRate * seconds)
    const buf = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c)
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay)
    }
    return buf
  }

  noiseBuffer(seconds = 4) {
    const ctx = this.ctx
    const len = ctx.sampleRate * seconds
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = buf.getChannelData(0)
    // pink-ish noise (Paul Kellet)
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1
      b0 = 0.99886 * b0 + w * 0.0555179
      b1 = 0.99332 * b1 + w * 0.0750759
      b2 = 0.969 * b2 + w * 0.153852
      b3 = 0.8665 * b3 + w * 0.3104856
      b4 = 0.55 * b4 + w * 0.5329522
      b5 = -0.7616 * b5 - w * 0.016898
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11
      b6 = w * 0.115926
    }
    return buf
  }

  buildWind() {
    const ctx = this.ctx
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuffer(6)
    src.loop = true
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 520
    bp.Q.value = 0.6
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 1400
    this.windGain = ctx.createGain()
    this.windGain.gain.value = 0.25
    // slow LFOs make the wind breathe
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.07
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = 260
    lfo.connect(lfoGain).connect(bp.frequency)
    const lfo2 = ctx.createOscillator()
    lfo2.frequency.value = 0.11
    const lfo2Gain = ctx.createGain()
    lfo2Gain.gain.value = 0.12
    lfo2.connect(lfo2Gain).connect(this.windGain.gain)
    src.connect(bp).connect(lp).connect(this.windGain).connect(this.master)
    this.windGain.connect(this.reverb)
    src.start()
    lfo.start()
    lfo2.start()
    this.windFilter = bp
  }

  buildPad() {
    const ctx = this.ctx
    this.padBus = ctx.createGain()
    this.padBus.gain.value = 0.16
    this.padFilter = ctx.createBiquadFilter()
    this.padFilter.type = 'lowpass'
    this.padFilter.frequency.value = 900
    this.padFilter.Q.value = 0.5
    this.padBus.connect(this.padFilter)
    this.padFilter.connect(this.master)
    this.padFilter.connect(this.reverb)
  }

  playChord(time) {
    const ctx = this.ctx
    const chord = CHORDS[this.chordIndex % CHORDS.length]
    this.chordIndex++
    const dur = 9
    chord.forEach((n, i) => {
      for (const det of [-5, 5]) {
        const o = ctx.createOscillator()
        o.type = i === 0 ? 'sine' : 'triangle'
        o.frequency.value = NOTE(n)
        o.detune.value = det + (Math.random() - 0.5) * 4
        const g = ctx.createGain()
        g.gain.setValueAtTime(0, time)
        g.gain.linearRampToValueAtTime(i === 0 ? 0.32 : 0.14, time + 3.2)
        g.gain.setValueAtTime(i === 0 ? 0.32 : 0.14, time + dur - 2)
        g.gain.linearRampToValueAtTime(0, time + dur + 2.5)
        const pan = ctx.createStereoPanner()
        pan.pan.value = (i / chord.length - 0.5) * 0.8 * (det > 0 ? 1 : -1)
        o.connect(g).connect(pan).connect(this.padBus)
        o.start(time)
        o.stop(time + dur + 3)
      }
    })
    return dur
  }

  bell(midi, time, vol = 0.12, pan = 0) {
    const ctx = this.ctx
    const f = NOTE(midi)
    const out = ctx.createGain()
    out.gain.value = vol
    const p = ctx.createStereoPanner()
    p.pan.value = pan
    out.connect(p)
    p.connect(this.master)
    p.connect(this.reverb)
    // inharmonic partials for a glassy chime
    ;[[1, 1, 2.8], [2.76, 0.42, 1.6], [5.4, 0.2, 0.9], [8.9, 0.08, 0.5]].forEach(([ratio, amp, decay]) => {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = f * ratio
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, time)
      g.gain.linearRampToValueAtTime(amp, time + 0.006)
      g.gain.exponentialRampToValueAtTime(0.0001, time + decay)
      o.connect(g).connect(out)
      o.start(time)
      o.stop(time + decay + 0.1)
    })
  }

  bird(time) {
    const ctx = this.ctx
    const pan = ctx.createStereoPanner()
    pan.pan.value = Math.random() * 1.6 - 0.8
    const g = ctx.createGain()
    g.gain.value = 0.05 * this.day
    pan.connect(g)
    g.connect(this.master)
    g.connect(this.reverb)
    const kind = Math.floor(Math.random() * 3)
    const notes = 2 + Math.floor(Math.random() * 5)
    let t = time
    const base = 2400 + Math.random() * 1800
    for (let i = 0; i < notes; i++) {
      const o = ctx.createOscillator()
      o.type = 'sine'
      const e = ctx.createGain()
      const d = kind === 0 ? 0.07 : kind === 1 ? 0.12 : 0.04
      const f0 = base * (kind === 1 ? 1 + i * 0.06 : 1)
      o.frequency.setValueAtTime(f0, t)
      o.frequency.exponentialRampToValueAtTime(f0 * (kind === 2 ? 0.8 : 1.45), t + d)
      e.gain.setValueAtTime(0, t)
      e.gain.linearRampToValueAtTime(1, t + 0.01)
      e.gain.exponentialRampToValueAtTime(0.001, t + d)
      o.connect(e).connect(pan)
      o.start(t)
      o.stop(t + d + 0.02)
      t += d + (kind === 2 ? 0.02 : 0.05 + Math.random() * 0.05)
    }
  }

  buildCrickets() {
    const ctx = this.ctx
    this.cricketGain = ctx.createGain()
    this.cricketGain.gain.value = 0
    const o = ctx.createOscillator()
    o.frequency.value = 4400
    const am = ctx.createGain()
    am.gain.value = 0
    const pulse = ctx.createOscillator()
    pulse.type = 'square'
    pulse.frequency.value = 32
    const pulseGain = ctx.createGain()
    pulseGain.gain.value = 0.5
    pulse.connect(pulseGain).connect(am.gain)
    // chirp envelope: bursts of pulses
    const burst = ctx.createOscillator()
    burst.type = 'square'
    burst.frequency.value = 2.1
    const burstGain = ctx.createGain()
    burstGain.gain.value = 0.5
    const burstShaper = ctx.createGain()
    burst.connect(burstGain).connect(burstShaper.gain)
    o.connect(am).connect(burstShaper).connect(this.cricketGain)
    const pan = ctx.createStereoPanner()
    pan.pan.value = 0.35
    this.cricketGain.connect(pan).connect(this.master)
    o.start()
    pulse.start()
    burst.start()
  }

  tick() {
    const ctx = this.ctx
    if (!ctx) return
    const now = ctx.currentTime
    const ahead = now + 0.3
    if (this.nextChord < ahead) this.nextChord += this.playChord(this.nextChord)
    if (this.day > 0.2 && this.nextBird < ahead) {
      this.bird(this.nextBird)
      this.nextBird += 1.2 + Math.random() * 4.5
    } else if (this.nextBird < ahead) this.nextBird = ahead + 2
    if (this.nextChime < ahead) {
      const n = PENTA[Math.floor(Math.random() * PENTA.length)]
      this.bell(n, this.nextChime, 0.035 + this.night * 0.03, Math.random() * 1.4 - 0.7)
      this.nextChime += 3 + Math.random() * 6 - this.night * 1.5
    }
  }

  /** day: 0..1, night: 0..1 */
  setEnvironment(day, night) {
    if (!this.ctx) return
    this.day = day
    this.night = night
    const t = this.ctx.currentTime
    this.cricketGain.gain.setTargetAtTime(0.018 * night, t, 0.8)
    this.windGain.gain.setTargetAtTime(0.16 + 0.12 * day, t, 1)
    this.padFilter.frequency.setTargetAtTime(700 + 900 * day + 300 * night, t, 1.5)
  }

  cue(name) {
    if (!this.ctx || this.muted) return
    const t = this.ctx.currentTime + 0.05
    const arp = (notes, step, vol) => notes.forEach((n, i) => this.bell(n, t + i * step, vol, (i / notes.length - 0.5) * 1.2))
    switch (name) {
      case 'firstLight':
        this.bell(86, t, 0.08, 0)
        break
      case 'bloom':
        arp([74, 78, 81, 86, 90], 0.12, 0.07)
        break
      case 'reveal':
        this.padFilter.frequency.setTargetAtTime(2200, t, 1.2)
        this.padFilter.frequency.setTargetAtTime(1300, t + 4, 2)
        break
      case 'bloomWave':
        arp([81, 83, 86, 88, 90, 93, 95], 0.18, 0.06)
        break
      case 'dusk':
        this.bell(62, t, 0.08, -0.3)
        this.bell(69, t + 0.4, 0.06, 0.3)
        break
      case 'stars':
        arp([93, 90, 88, 86], 0.25, 0.045)
        break
      case 'gather':
        arp([74, 76, 78, 81, 83, 86, 88, 90, 93], 0.32, 0.05)
        break
      case 'message':
        arp([62, 69, 74, 78, 81, 86], 0.09, 0.09)
        this.padFilter.frequency.setTargetAtTime(2400, t, 0.8)
        break
      case 'select':
        this.bell(PENTA[Math.floor(Math.random() * 5) + 3], t, 0.06, 0)
        break
      default:
        break
    }
  }

  /** The synthesised ambience steps back (but stays) when a song is playing. */
  ambienceLevel() {
    if (this.muted) return 0
    return this.musicUrl ? 0.38 : 0.9
  }

  setMuted(m) {
    this.muted = m
    if (this.music) {
      if (m) this.music.pause()
      else if (this.started) this.music.play().catch(() => {})
    }
    if (!this.ctx) return
    this.master.gain.setTargetAtTime(this.ambienceLevel(), this.ctx.currentTime, 0.4)
  }

  /** Loops a song under the garden. Pass null to remove it. */
  setMusic(url) {
    if (this.music) {
      this.music.pause()
      this.music.removeAttribute('src')
      this.music.load()
    }
    this.musicUrl = url
    if (url) {
      if (!this.music) {
        this.music = new Audio()
        this.music.loop = true
        this.music.preload = 'auto'
      }
      this.music.src = url
      this.music.volume = this.musicVolume
      if (this.started && !this.muted) this.playMusic()
    }
    if (this.ctx) this.master.gain.setTargetAtTime(this.ambienceLevel(), this.ctx.currentTime, 0.8)
  }

  playMusic() {
    if (!this.music || this.muted) return
    // a gentle fade-in instead of the song starting at full volume
    this.music.volume = 0
    const p = this.music.play()
    p?.catch(() => {})
    const target = this.musicVolume
    const t0 = performance.now()
    clearInterval(this.musicFade)
    this.musicFade = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / 3500)
      if (this.music) this.music.volume = target * k * k
      if (k >= 1) clearInterval(this.musicFade)
    }, 50)
  }

  pauseForHidden(hidden) {
    if (!this.music || !this.musicUrl) return
    if (hidden) this.music.pause()
    else if (this.started && !this.muted) this.music.play().catch(() => {})
  }
}

export const audio = new AudioEngine()
