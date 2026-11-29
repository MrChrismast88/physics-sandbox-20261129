// audio.js — Bridgewright's tiny synthesized sound board.
//
// One job: make every sound from raw WebAudio oscillators — a woody thock
// when a part is placed, a crack when a beam snaps, a chime when the ball
// reaches the goal. No audio files, no network, nothing to load.

export function createSoundBoard() {
  const board = {
    ctx: null,
    muted: false,
    ensure() {
      if (!this.ctx) {
        try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { this.ctx = null; }
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    },
    blip(freq, dur, type, gainValue) {
      if (this.muted) return;
      const ctx = this.ensure();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(gainValue, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + dur);
    },
    place() { this.blip(220, 0.09, 'triangle', 0.12); },
    snap() {
      this.blip(140, 0.16, 'sawtooth', 0.16);
      this.blip(90, 0.2, 'square', 0.1);
    },
    roll() { this.blip(330, 0.12, 'sine', 0.1); },
    erase() { this.blip(180, 0.08, 'sine', 0.08); },
    win() {
      this.blip(523, 0.16, 'triangle', 0.14);
      setTimeout(() => this.blip(659, 0.16, 'triangle', 0.14), 120);
      setTimeout(() => this.blip(784, 0.3, 'triangle', 0.16), 240);
    },
    thud() { this.blip(70, 0.1, 'sine', 0.1); },
  };
  return board;
}
