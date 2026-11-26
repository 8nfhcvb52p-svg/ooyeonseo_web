// Three short PCM sounds: crisp crack, rounded pop, and low bubble pop.
// They are generated once and reused, with no network or audio-file dependency.
export class PopSound {
  enabled = true
  private context: AudioContext | undefined
  private output: GainNode | undefined
  private buffers: AudioBuffer[] = []
  private voices: AudioBufferSourceNode[] = []

  unlock() {
    if (!this.enabled) return
    try {
      if (!this.context) {
        const context = new AudioContext()
        this.context = context
        const compressor = context.createDynamicsCompressor()
        compressor.threshold.value = -17
        compressor.knee.value = 12
        compressor.ratio.value = 8
        compressor.attack.value = .001
        compressor.release.value = .09
        this.output = context.createGain()
        this.output.gain.value = .52
        this.output.connect(compressor)
        compressor.connect(context.destination)
        this.buffers = [0, 1, 2].map(kind => this.makeSound(context, kind))
      }
      if (this.context.state === 'suspended') void this.context.resume().catch(() => {})
    } catch {
      // The sheet remains usable if the device cannot create an audio context.
    }
  }

  private makeSound(context: AudioContext, kind: number): AudioBuffer {
    const durations = [.075, .115, .155]
    const duration = durations[kind]!
    const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate)
    const samples = buffer.getChannelData(0)
    let phase = 0
    let previousNoise = 0
    for (let i = 0; i < samples.length; i++) {
      const time = i / context.sampleRate
      const progress = time / duration
      const noise = Math.random() * 2 - 1
      const crack = (noise - previousNoise) * .5
      previousNoise = noise
      const basePitch = [1500, 820, 480][kind]!
      const frequency = basePitch * Math.exp(-time * [70, 45, 30][kind]!) + 65
      phase += Math.PI * 2 * frequency / context.sampleRate
      const envelope = Math.min(1, time / .0005) * Math.exp(-time * [95, 65, 43][kind]!)
      const tail = Math.pow(1 - progress, 2)
      const tone = Math.sin(phase) * [.25, .64, .8][kind]!
      const snap = crack * [.95, .5, .25][kind]!
      const secondCrack = kind === 0 && time > .011 && time < .017 ? noise * .13 : 0
      samples[i] = Math.tanh((tone + snap + secondCrack) * envelope * tail * 1.8)
    }
    return buffer
  }

  play() {
    if (!this.enabled || !this.context || !this.output || this.buffers.length !== 3) return
    const source = this.context.createBufferSource()
    source.buffer = this.buffers[Math.floor(Math.random() * 3)]!
    source.connect(this.output)
    if (this.voices.length >= 12) this.voices.shift()?.stop()
    this.voices.push(source)
    source.onended = () => {
      source.disconnect()
      const index = this.voices.indexOf(source)
      if (index >= 0) this.voices.splice(index, 1)
    }
    source.start()
  }
}
