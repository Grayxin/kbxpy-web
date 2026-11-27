/**
 * Native Web Audio API sound & BGM manager for extracted SWF audio assets.
 */

export class AudioManager {
  constructor(lib, baseUrl = './assets/audio') {
    this.lib = lib;
    this.baseUrl = baseUrl;
    this.ctx = null;
    this.muted = false;
    this.bgmVolume = 0.45;
    this.sfxVolume = 0.7;
    this.buffers = new Map();
    this.loading = new Map();
    this.currentBgmName = null;
    this.bgmSource = null;
    this.bgmGain = null;
    this.unlocked = false;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setValueAtTime(muted ? 0 : this.bgmVolume, this.ctx.currentTime);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  _resolveCid(idOrExportName) {
    if (typeof idOrExportName === 'number') return idOrExportName;
    const cid = this.lib.getExportId(idOrExportName);
    return cid != null ? cid : null;
  }

  async _loadBuffer(cid) {
    if (this.buffers.has(cid)) return this.buffers.get(cid);
    if (this.loading.has(cid)) return this.loading.get(cid);
    const fname = this.lib.soundsMeta[String(cid)];
    if (!fname || !this.ctx) return null;

    const p = fetch(`${this.baseUrl}/${fname}`)
      .then((r) => r.arrayBuffer())
      .then((ab) => this.ctx.decodeAudioData(ab))
      .then((buf) => {
        this.buffers.set(cid, buf);
        this.loading.delete(cid);
        return buf;
      })
      .catch(() => {
        this.loading.delete(cid);
        return null;
      });
    this.loading.set(cid, p);
    return p;
  }

  preloadCore() {
    if (!this.ctx) return;
    const coreNames = [
      'music_Dad n Me.wav',
      'music_Dad n Me GUITAR.wav',
      '05 boss.wav',
      'sound_Swing1.wav', 'sound_Swing2.wav', 'sound_Swing3.wav', 'sound_Swing4.wav',
      'sound_GoodPunch1.wav', 'sound_GoodPunch2.wav', 'sound_GoodPunch3.wav', 'sound_GoodPunch4.wav',
      'sound_HardPunch1.wav', 'sound_HardPunch2.wav', 'sound_HardPunch3.wav',
      'sound_GoodSmack1.wav', 'sound_GoodSmack2.wav',
      'sound_Ground1.wav', 'sound_Ground2.wav', 'sound_Ground3.wav',
      'sound_explosion5', 'sound_explosion6',
      'sound_advance.wav', 'sound_bball_bounce.wav', 'sound_bball_swish.wav',
      'sound_evildie.wav', 'sound_evilgrunt1.wav', 'sound_thunderp.wav',
    ];
    for (const name of coreNames) {
      const cid = this._resolveCid(name);
      if (cid != null) this._loadBuffer(cid);
    }
  }

  playSfx(idOrName, volume = 1.0, playbackRate = 1.0) {
    if (this.muted || !this.ctx) return;
    const cid = this._resolveCid(idOrName);
    if (cid == null) return;

    const cached = this.buffers.get(cid);
    if (cached) {
      this._playBuf(cached, volume * this.sfxVolume, playbackRate);
    } else {
      this._loadBuffer(cid).then((buf) => {
        if (buf && !this.muted) this._playBuf(buf, volume * this.sfxVolume, playbackRate);
      });
    }
  }

  _playBuf(buffer, vol, rate = 1.0) {
    if (!this.ctx) return;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.value = rate;
      const gain = this.ctx.createGain();
      gain.gain.value = vol;
      src.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(0);
    } catch {
      // ignore audio context edge cases
    }
  }

  async playBgm(exportName) {
    if (this.currentBgmName === exportName && this.bgmSource) return;
    this.stopBgm();
    this.currentBgmName = exportName;
    if (!this.ctx) return;
    const cid = this._resolveCid(exportName);
    if (cid == null) return;
    const buf = await this._loadBuffer(cid);
    if (!buf || this.currentBgmName !== exportName) return;

    try {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const gain = this.ctx.createGain();
      gain.gain.value = this.muted ? 0 : this.bgmVolume;
      src.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(0);
      this.bgmSource = src;
      this.bgmGain = gain;
    } catch {
      // ignore
    }
  }

  stopBgm() {
    if (this.bgmSource) {
      try {
        this.bgmSource.stop();
      } catch {
        // ignore
      }
      this.bgmSource = null;
    }
    this.currentBgmName = null;
  }

  playSwing(heavy = false) {
    const pool = heavy
      ? ['sound_Swing4.wav', 'sound_Swing5.wav', 'sound_Swing6.wav']
      : ['sound_Swing1.wav', 'sound_Swing2.wav', 'sound_Swing3.wav'];
    this.playSfx(pool[Math.floor(Math.random() * pool.length)], heavy ? 0.85 : 0.65);
  }

  playPunch() {
    const pool = ['sound_GoodPunch1.wav', 'sound_GoodPunch2.wav', 'sound_GoodPunch3.wav', 'sound_GoodPunch4.wav', 'sound_GoodSmack1.wav', 'sound_GoodSmack2.wav'];
    this.playSfx(pool[Math.floor(Math.random() * pool.length)], 0.9);
  }

  playHardPunch() {
    const pool = ['sound_HardPunch1.wav', 'sound_HardPunch2.wav', 'sound_HardPunch3.wav'];
    this.playSfx(pool[Math.floor(Math.random() * pool.length)], 1.0);
  }

  playGround() {
    const pool = ['sound_Ground1.wav', 'sound_Ground2.wav', 'sound_Ground3.wav', 'sound_Ground4.wav', 'sound_Ground5.wav', 'sound_Ground6.wav'];
    this.playSfx(pool[Math.floor(Math.random() * pool.length)], 0.75);
  }

  playExplosion() {
    this.playSfx(Math.random() < 0.5 ? 'sound_explosion5' : 'sound_explosion6', 1.0);
  }
}
