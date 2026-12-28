export class WayangAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private hiss: GainNode | null = null;
  private wind: GainNode | null = null;
  private drone: GainNode | null = null;
  muted = false;
  private started = false;
  private nextNote = 0;
  private distortion = 0;

  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.7;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    if (!this.started) this.startBed();
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.7, this.ctx.currentTime, 0.05);
  }

  setDistortion(v: number) {
    this.distortion = Math.max(0, Math.min(1, v));
  }

  private noiseBuffer(seconds = 2) {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  private startBed() {
    if (!this.ctx || !this.master) return;
    this.started = true;
    const ctx = this.ctx;

    const windSrc = ctx.createBufferSource();
    windSrc.buffer = this.noiseBuffer(3);
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = 420;
    windFilter.Q.value = 0.6;
    this.wind = ctx.createGain();
    this.wind.gain.value = 0.045;
    windSrc.connect(windFilter).connect(this.wind).connect(this.master);
    windSrc.start();

    const hissSrc = ctx.createBufferSource();
    hissSrc.buffer = this.noiseBuffer(2);
    hissSrc.loop = true;
    const hissFilter = ctx.createBiquadFilter();
    hissFilter.type = "highpass";
    hissFilter.frequency.value = 2400;
    this.hiss = ctx.createGain();
    this.hiss.gain.value = 0.018;
    hissSrc.connect(hissFilter).connect(this.hiss).connect(this.master);
    hissSrc.start();

    const drone = ctx.createOscillator();
    drone.type = "sine";
    drone.frequency.value = 73.4;
    this.drone = ctx.createGain();
    this.drone.gain.value = 0.03;
    drone.connect(this.drone).connect(this.master);
    drone.start();
  }

  update(time: number, tension: number) {
    if (!this.ctx || !this.started) return;
    if (this.wind) this.wind.gain.setTargetAtTime(0.035 + tension * 0.04, this.ctx.currentTime, 0.4);
    if (time > this.nextNote) {
      this.gamelan(tension);
      this.nextNote = time + 1.6 + Math.random() * 2.2 - tension * 0.6;
    }
  }

  private tone(freq: number, dur: number, gain: number, type: OscillatorType, when = 0, detune = 0) {
    if (!this.ctx || !this.master) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    osc.detune.value = detune;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  gamelan(tension = 0) {
    // Slendro-like pentatonic
    const scale = [196, 220, 261.6, 293.7, 349.2, 392, 440, 523.3];
    const f = scale[Math.floor(Math.random() * scale.length)];
    const detune = this.distortion * (Math.random() * 40 - 20) + tension * 8;
    this.tone(f, 1.8, 0.045, "sine", 0, detune);
    this.tone(f * 2.01, 1.1, 0.018, "triangle", 0.01, detune);
    if (this.distortion > 0.35) this.tone(f * 1.5, 0.8, 0.012 * this.distortion, "sawtooth", 0.04, detune * 2);
  }

  creak() {
    if (!this.ctx) return;
    const f = 90 + Math.random() * 50;
    this.tone(f, 0.45, 0.04, "sawtooth");
    this.tone(f * 1.7, 0.3, 0.015, "triangle", 0.05);
  }

  clack() {
    this.tone(180, 0.08, 0.06, "square");
    this.tone(420, 0.06, 0.03, "triangle", 0.03);
  }

  pickup() {
    const notes = [293.7, 349.2, 392, 523.3];
    notes.forEach((n, i) => this.tone(n, 0.7, 0.05, "sine", i * 0.09));
  }

  caught() {
    this.tone(70, 0.7, 0.08, "sawtooth");
    this.tone(110, 0.5, 0.04, "square", 0.05);
    this.clack();
  }

  gong(relief = true) {
    if (!this.ctx || !this.master) return;
    const base = relief ? 98 : 65;
    this.tone(base, 3.2, 0.09, "sine");
    this.tone(base * 1.48, 2.4, 0.04, "triangle", 0.02);
    this.tone(base * 2.76, 1.6, 0.02, "sine", 0.04);
  }

  flicker() {
    this.tone(1400, 0.05, 0.02, "square");
  }
}
