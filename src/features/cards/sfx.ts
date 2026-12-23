// Tiny game sounds synthesized with Web Audio: no audio files to download or cache.
// Call from a tap handler (iOS only starts an AudioContext inside a user gesture).

let ctx: AudioContext | null = null

function notes(freqs: number[], step: number, type: OscillatorType, volume: number) {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    const t0 = ctx.currentTime + 0.01
    freqs.forEach((f, i) => {
      const osc = ctx!.createOscillator()
      const gain = ctx!.createGain()
      const start = t0 + i * step
      const end = start + step * 1.8
      osc.type = type
      osc.frequency.value = f
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.0001, end)
      osc.connect(gain).connect(ctx!.destination)
      osc.start(start)
      osc.stop(end + 0.02)
    })
  } catch {
    /* no Web Audio: play silently */
  }
}

/** Bright rising chime. */
export const sfxRight = () => notes([659, 880, 1319], 0.08, 'sine', 0.18)
/** Soft low "boop" (not scary). */
export const sfxWrong = () => notes([247, 196], 0.11, 'triangle', 0.14)
/** Little fanfare at the end of a game. */
export const sfxFanfare = () => notes([523, 659, 784, 1047], 0.11, 'sine', 0.16)
