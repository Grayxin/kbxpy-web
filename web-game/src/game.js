/**
 * Main native HTML5 Canvas game engine for Dad 'n Me (狂扁小朋友 Web Edition · By Gray).
 */

import { PlayerEntity, EnemyEntity, PropEntity, FXEntity } from './entities.js';
import { LEVEL_WAVES, INITIAL_PROPS } from './waves.js';

const STAGE_W = 640;
const STAGE_H = 480;
const WORLD_OFFSET_Y = 87.1; // Authentic Sprite 1745 Y offset on stage

// Names inside Sprite 1745 replaced by interactive PropEntities (including object5 spring-cat!) or foreground layer
const WORLD_BG_HIDDEN = [
  'bg0', 'soccerball', 'bball', 'object1', 'object2', 'object3', 'object4', 'object5',
  'mower', 'drugmart_trash', 'propaine4', 'propaine5', 'propaine6', 'med1',
];

export class Game {
  constructor(canvas, lib, audio, input) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.lib = lib;
    this.audio = audio;
    this.input = input;

    this.mode = 'title'; // title, playing, paused, ending, gameover
    this.tickCount = 0;
    this.hitStop = 0;
    this.shakeMag = 0;
    this.shakeTime = 0;

    // Camera (world X coordinate at left edge of 640px screen)
    this.camX = -680;
    this.maxUnlockedCamX = -360;

    // Score & combat stats
    this.score = 0;
    this.kills = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.comboScale = 1;
    this.lastHitEnemy = null;
    this.lastHitTimer = 0;
    this.bannerText = '';
    this.bannerTimer = 0;
    this.goArrowTimer = 0;

    // Waves & entities
    this.waveIndex = 0;
    this.waveActive = false;
    this.player = null;
    this.enemies = [];
    this.props = [];
    this.fxList = [];

    // Pure game world & character clips (zero Newgrounds/sponsor ad clips!)
    this.skyBg = lib.createMovieClip(1400);
    this.worldBg = lib.createMovieClip(1745);
    if (this.worldBg) {
      this.worldBg.stop();
      for (const n of WORLD_BG_HIDDEN) {
        this.worldBg.setChildVisible(n, false);
      }
    }
    this.worldFg = lib.createMovieClip(1744);
    if (this.worldFg) this.worldFg.stop();
    this.goArrowClip = lib.createMovieClip(1857);

    // Clean ad-free showcase clips for Title / Victory / Game Over screens
    this.titleHero = lib.createMovieClip('dude');
    if (this.titleHero) this.titleHero.gotoAndStop('knuckles');
    this.titleShadow = lib.createMovieClip('shadow');

    this.titleKidLeft = lib.createMovieClip('kid');
    if (this.titleKidLeft) {
      this.titleKidLeft.setSubClipFrame(501, 4);
      this.titleKidLeft.setSubClipFrame(529, 3);
      this.titleKidLeft.gotoAndStop('sandboxcry');
    }
    this.titleKidRight = lib.createMovieClip('kid');
    if (this.titleKidRight) {
      this.titleKidRight.setSubClipFrame(501, 14);
      this.titleKidRight.setSubClipFrame(529, 12);
      this.titleKidRight.gotoAndStop('walk');
    }

    this.resultHero = lib.createMovieClip('dude');

    this.input.onActionCallback = () => {
      if (!this.audio.unlocked) {
        this.audio.unlock();
        this.audio.preloadCore();
      }
    };
  }

  startNewGame() {
    this.audio.unlock();
    this.audio.preloadCore();

    this.mode = 'playing';
    this.score = 0;
    this.kills = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.lastHitEnemy = null;
    this.lastHitTimer = 0;
    this.hitStop = 0;
    this.shakeMag = 0;
    this.shakeTime = 0;

    this.camX = -680;
    this.waveIndex = 0;
    this.waveActive = false;
    this.maxUnlockedCamX = LEVEL_WAVES[0].lockX;

    this.player = new PlayerEntity(this.lib, -460, 295);
    this.enemies = [];
    this.fxList = [];
    this.props = INITIAL_PROPS.map((p) => new PropEntity(this.lib, p.type, p.x, p.y));

    this.audio.playBgm('music_Dad n Me.wav');
    this.showBanner('STAGE 1 · 游乐场暴走开始!');
    this._triggerWave(0);
  }

  restoreNormalBgm() {
    if (this.mode !== 'playing') return;
    const curWave = LEVEL_WAVES[Math.min(this.waveIndex, LEVEL_WAVES.length - 1)];
    if (this.waveActive && curWave && curWave.isBoss) {
      this.audio.playBgm('05 boss.wav');
    } else {
      this.audio.playBgm('music_Dad n Me.wav');
    }
  }

  showBanner(text, duration = 75) {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  shake(mag, duration) {
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  spawnFX(type, x, y, z = 0, sx = 1, sy = 1) {
    this.fxList.push(new FXEntity(this.lib, type, x, y, z, sx, sy));
  }

  registerHit(enemy, dmg, heavy) {
    this.combo++;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    this.comboTimer = 75;
    this.comboScale = heavy ? 1.55 : 1.3;
    this.score += dmg * (1 + Math.floor(this.combo / 5));
    this.lastHitEnemy = enemy;
    this.lastHitTimer = 150;
  }

  resetCombo() {
    this.combo = 0;
    this.comboTimer = 0;
  }

  onEnemyKilled(enemy) {
    this.kills++;
    this.score += enemy.isBoss ? 2500 : 250;
    if (enemy.type === 'boss1') {
      this.showBanner('FINAL BOSS DEFEATED!!', 120);
      this.audio.playSfx('sound_advance.wav', 1.0);
      setTimeout(() => {
        if (this.mode === 'playing') this.triggerEnding();
      }, 2200);
    }
  }

  triggerEnding() {
    this.mode = 'ending';
    this.audio.playBgm('music_Dad n Me.wav');
    if (this.resultHero) this.resultHero.gotoAndStop('powerup');
  }

  triggerGameOver() {
    setTimeout(() => {
      if (this.mode === 'playing' && this.player && this.player.dead) {
        this.mode = 'gameover';
        this.audio.stopBgm();
        if (this.resultHero) this.resultHero.gotoAndStop('die');
      }
    }, 1500);
  }

  _triggerWave(idx) {
    if (idx >= LEVEL_WAVES.length) return;
    const wave = LEVEL_WAVES[idx];
    this.waveIndex = idx;
    this.waveActive = true;
    this.maxUnlockedCamX = wave.lockX;
    this.goArrowTimer = 0;
    this.showBanner(`WAVE ${wave.id} · ${wave.name}`, 90);

    for (const sp of wave.spawns) {
      this.enemies.push(new EnemyEntity(this.lib, sp));
    }

    if (wave.isBoss) {
      this.audio.playBgm('05 boss.wav');
      this.shake(10, 10);
    } else if (wave.isMiniBoss) {
      this.audio.playSfx('sound_evilgrunt1.wav', 1.0);
    }
  }

  /** Fixed 30fps logic tick matching SWF native frame rate */
  tick() {
    this.tickCount++;

    if (this.input.wasPressed('mute')) {
      this.audio.toggleMute();
    }

    if (this.mode === 'title') {
      if (this.titleHero) this.titleHero.advanceChildren();
      if (this.titleKidLeft) this.titleKidLeft.advanceChildren();
      if (this.titleKidRight) this.titleKidRight.advanceChildren();
      if (this.input.wasPressed('start') || this.input.wasPressed('light')) {
        this.startNewGame();
      }
      this.input.endFrame();
      return;
    }

    if (this.mode === 'ending' || this.mode === 'gameover') {
      if (this.resultHero) this.resultHero.advanceChildren();
      if (this.input.wasPressed('start')) {
        this.startNewGame();
      }
      this.input.endFrame();
      return;
    }

    if (this.input.wasPressed('pause')) {
      this.mode = this.mode === 'paused' ? 'playing' : 'paused';
      this.input.endFrame();
      return;
    }

    if (this.mode === 'paused') {
      this.input.endFrame();
      return;
    }

    // Playing tick
    if (this.shakeTime > 0) {
      this.shakeTime--;
      if (this.shakeTime === 0) this.shakeMag = 0;
    }
    if (this.bannerTimer > 0) this.bannerTimer--;
    if (this.lastHitTimer > 0) this.lastHitTimer--;
    if (this.comboTimer > 0) {
      this.comboTimer--;
      if (this.comboTimer === 0) this.combo = 0;
    }
    if (this.comboScale > 1) {
      this.comboScale = Math.max(1, this.comboScale - 0.08);
    }

    if (this.hitStop > 0) {
      this.hitStop--;
      this.input.endFrame();
      return;
    }

    this.player.update(this, this.input);
    for (const e of this.enemies) e.update(this);
    for (const p of this.props) p.update(this);
    for (const fx of this.fxList) fx.update();

    this.enemies = this.enemies.filter((e) => !e.dead || e.removeTimer <= 55);
    this.props = this.props.filter((p) => !p.dead);
    this.fxList = this.fxList.filter((fx) => !fx.dead);

    const aliveEnemies = this.enemies.filter((e) => !e.dead);
    if (this.waveActive && aliveEnemies.length === 0) {
      this.waveActive = false;
      const nextIdx = this.waveIndex + 1;
      if (nextIdx < LEVEL_WAVES.length) {
        this.maxUnlockedCamX = LEVEL_WAVES[nextIdx].lockX;
        this.goArrowTimer = 180;
        this.audio.playSfx('sound_advance.wav', 0.85);
      } else {
        this.maxUnlockedCamX = 11750;
      }
    }

    if (!this.waveActive && this.waveIndex + 1 < LEVEL_WAVES.length) {
      const nextWave = LEVEL_WAVES[this.waveIndex + 1];
      if (this.player.x >= nextWave.triggerX) {
        this._triggerWave(this.waveIndex + 1);
      }
    }

    if (this.goArrowTimer > 0) {
      this.goArrowTimer--;
      if (this.goArrowClip) this.goArrowClip.advance();
    }

    const desiredCamX = this.player.x - 240;
    const minCam = -680;
    const clampedTarget = Math.max(minCam, Math.min(this.maxUnlockedCamX, desiredCamX));
    this.camX += (clampedTarget - this.camX) * 0.14;

    this.input.endFrame();
  }

  _renderWorldBackdrop(ctx, camX, sx = 0, sy = 0) {
    ctx.fillStyle = '#6ec6ff';
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    if (this.skyBg) {
      const parallax = -(camX * 0.12) % 900;
      this.skyBg.x = 900 + parallax;
      this.skyBg.y = 149;
      this.skyBg.scaleY = 1;
      this.skyBg.render(ctx);
    }

    ctx.save();
    ctx.translate(-camX + sx, WORLD_OFFSET_Y + sy);
    if (this.worldBg) {
      this.worldBg.render(ctx, null, false, { minX: camX, maxX: camX + STAGE_W });
    }
    ctx.restore();
  }

  render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.clearRect(0, 0, STAGE_W, STAGE_H);

    if (this.mode === 'title') {
      this._renderTitle(ctx);
      ctx.restore();
      return;
    }

    if (this.mode === 'ending') {
      this._renderResultScreen(ctx, {
        title: 'VICTORY! 称霸全街区!',
        subtitle: '最终大王已被彻底击溃!',
        color: '#facc15',
        tint: 'rgba(18, 12, 32, 0.58)',
      });
      ctx.restore();
      return;
    }

    if (this.mode === 'gameover') {
      this._renderResultScreen(ctx, {
        title: 'GAME OVER',
        subtitle: '倒下了……但随时可以再战!',
        color: '#ef4444',
        tint: 'rgba(38, 6, 12, 0.72)',
      });
      ctx.restore();
      return;
    }

    let sx = 0, sy = 0;
    if (this.shakeTime > 0 && this.shakeMag > 0) {
      sx = (Math.random() - 0.5) * this.shakeMag;
      sy = (Math.random() - 0.5) * this.shakeMag;
    }

    // 1. Sky backdrop
    ctx.fillStyle = '#6ec6ff';
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    if (this.skyBg) {
      const parallax = -(this.camX * 0.12) % 900;
      this.skyBg.x = 900 + parallax;
      this.skyBg.y = 149;
      this.skyBg.scaleY = 1;
      this.skyBg.render(ctx);
    }

    // 2. World space
    ctx.save();
    ctx.translate(-this.camX + sx, WORLD_OFFSET_Y + sy);

    const cullRect = { minX: this.camX, maxX: this.camX + STAGE_W };
    if (this.worldBg) {
      this.worldBg.render(ctx, null, false, cullRect);
    }

    // 3. 2.5D Y-sorted dynamic entities
    const renderList = [];
    if (this.player) renderList.push({ y: this.player.y, obj: this.player });
    for (const e of this.enemies) renderList.push({ y: e.y, obj: e });
    for (const p of this.props) renderList.push({ y: p.y, obj: p });
    for (const fx of this.fxList) renderList.push({ y: fx.y + 4, obj: fx });
    renderList.sort((a, b) => a.y - b.y);

    for (let i = 0; i < renderList.length; i++) {
      renderList[i].obj.render(ctx);
    }

    // 4. Foreground grass/railing overlay
    if (this.worldFg) {
      this.worldFg.x = 2237.2;
      this.worldFg.y = 563.9;
      this.worldFg.render(ctx, null, false, { minX: this.camX - 2237.2, maxX: this.camX + STAGE_W - 2237.2 });
    }

    ctx.restore();

    // 5. Rage mode vignette
    if (this.player && this.player.rageActive) {
      const grad = ctx.createRadialGradient(STAGE_W / 2, STAGE_H / 2, 160, STAGE_W / 2, STAGE_H / 2, 380);
      grad.addColorStop(0, 'rgba(255,0,0,0)');
      grad.addColorStop(1, 'rgba(220,20,20,0.28)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    }

    // 6. HUD Overlay
    this._renderHUD(ctx);

    if (this.mode === 'paused') {
      ctx.fillStyle = 'rgba(0,0,0,0.62)';
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);
      ctx.fillStyle = '#facc15';
      ctx.font = '900 42px Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', STAGE_W / 2, STAGE_H / 2 - 12);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 16px "Microsoft YaHei", sans-serif';
      ctx.fillText('按 P 或 ESC 继续游戏', STAGE_W / 2, STAGE_H / 2 + 26);
    }

    ctx.restore();
  }

  /** Clean, ad-free arcade title screen built with authentic park art + Gray author credit */
  _renderTitle(ctx) {
    // 1. Live playground park scenery backdrop (zero Newgrounds ads!)
    this._renderWorldBackdrop(ctx, -640);

    // Subtle dark gradient for crisp title contrast
    const grad = ctx.createLinearGradient(0, 0, 0, STAGE_H);
    grad.addColorStop(0, 'rgba(18, 8, 34, 0.72)');
    grad.addColorStop(0.45, 'rgba(18, 8, 34, 0.18)');
    grad.addColorStop(1, 'rgba(10, 6, 20, 0.78)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    // 2. Animated original vector characters on stage
    if (this.titleShadow) {
      this.titleShadow.x = 320;
      this.titleShadow.y = 352;
      this.titleShadow.scaleX = 1.65;
      this.titleShadow.scaleY = 1.45;
      this.titleShadow.render(ctx);
    }
    if (this.titleKidLeft) {
      this.titleKidLeft.x = 148;
      this.titleKidLeft.y = 345;
      this.titleKidLeft.scaleX = 1.1;
      this.titleKidLeft.scaleY = 1.1;
      this.titleKidLeft.render(ctx);
    }
    if (this.titleKidRight) {
      const runOffset = Math.sin(this.tickCount * 0.12) * 18;
      this.titleKidRight.x = 505 + runOffset;
      this.titleKidRight.y = 348;
      this.titleKidRight.scaleX = 1.1;
      this.titleKidRight.scaleY = 1.1;
      this.titleKidRight.render(ctx);
    }
    if (this.titleHero) {
      this.titleHero.x = 320;
      this.titleHero.y = 352;
      this.titleHero.scaleX = 1.45;
      this.titleHero.scaleY = 1.45;
      this.titleHero.render(ctx);
    }

    // 3. Bold Arcade Title & Gray Author Credit
    ctx.save();
    ctx.textAlign = 'center';

    ctx.font = '900 54px "Microsoft YaHei", Impact, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#140822';
    ctx.strokeText('狂扁小朋友', STAGE_W / 2, 92);
    const titleGrad = ctx.createLinearGradient(0, 42, 0, 100);
    titleGrad.addColorStop(0, '#fef08a');
    titleGrad.addColorStop(0.55, '#fb923c');
    titleGrad.addColorStop(1, '#ef4444');
    ctx.fillStyle = titleGrad;
    ctx.fillText('狂扁小朋友', STAGE_W / 2, 92);

    ctx.font = 'italic 900 22px Impact, sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#000';
    ctx.strokeText("DAD 'N ME · WEB EDITION", STAGE_W / 2, 126);
    ctx.fillStyle = '#e9d5ff';
    ctx.fillText("DAD 'N ME · WEB EDITION", STAGE_W / 2, 126);

    // Author badge: Gray
    ctx.fillStyle = 'rgba(126, 34, 206, 0.85)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(STAGE_W / 2 - 110, 140, 220, 30, 15);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.font = '900 14px "Microsoft YaHei", sans-serif';
    ctx.fillText('CREATED BY GRAY', STAGE_W / 2, 160);

    // Start CTA Banner
    const pulse = 0.72 + 0.28 * Math.sin(this.tickCount * 0.16);
    ctx.fillStyle = 'rgba(15, 10, 28, 0.88)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(110, 384, 420, 76, 12);
    ctx.fill();
    ctx.stroke();

    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#facc15';
    ctx.font = '900 24px Impact, "Microsoft YaHei", sans-serif';
    ctx.fillText('按 ENTER / 点击开始狂扁!', STAGE_W / 2, 418);

    ctx.globalAlpha = 1;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
    ctx.fillText('方向键移动(双击疾跑)  |  A/J 轻拳  |  S/K 重拳  |  D/空格 抓举投掷', STAGE_W / 2, 446);
    ctx.restore();
  }

  /** Clean, ad-free Game Over / Victory result screen credited to Gray */
  _renderResultScreen(ctx, { title, subtitle, color, tint }) {
    this._renderWorldBackdrop(ctx, this.camX);
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    if (this.resultHero) {
      this.resultHero.x = STAGE_W / 2;
      this.resultHero.y = 268;
      this.resultHero.scaleX = 1.35;
      this.resultHero.scaleY = 1.35;
      this.resultHero.render(ctx);
    }

    ctx.save();
    ctx.textAlign = 'center';

    ctx.font = '900 44px Impact, "Microsoft YaHei", sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#000';
    ctx.strokeText(title, STAGE_W / 2, 92);
    ctx.fillStyle = color;
    ctx.fillText(title, STAGE_W / 2, 92);

    ctx.font = 'bold 15px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(subtitle, STAGE_W / 2, 124);

    // Result card
    ctx.fillStyle = 'rgba(12, 8, 22, 0.88)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(125, 312, 390, 140, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px "Microsoft YaHei", sans-serif';
    ctx.fillText(`总分: ${this.score}   |   击倒: ${this.kills}   |   最高连击: ${this.maxCombo}`, STAGE_W / 2, 352);

    ctx.fillStyle = '#c084fc';
    ctx.font = 'bold 13px "Microsoft YaHei", sans-serif';
    ctx.fillText('BY GRAY · 原生 HTML5 重制版', STAGE_W / 2, 384);

    const pulse = 0.72 + 0.28 * Math.sin(this.tickCount * 0.16);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#facc15';
    ctx.font = '900 20px "Microsoft YaHei", Impact, sans-serif';
    ctx.fillText('按 ENTER / 点击再来一局', STAGE_W / 2, 428);
    ctx.restore();
  }

  _renderHUD(ctx) {
    const p = this.player;
    if (!p) return;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 12, 24, 0.78)';
    ctx.strokeStyle = p.rageActive ? '#ef4444' : '#a855f7';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(12, 10, 232, 66, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fff';
    ctx.font = '900 13px Impact, "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText("DAD'S SON", 22, 27);
    ctx.fillStyle = '#facc15';
    ctx.textAlign = 'right';
    ctx.fillText(`SCORE ${this.score}`, 234, 27);

    const hpPct = Math.max(0, p.hp / p.maxHp);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(22, 33, 212, 14);
    const hpGrad = ctx.createLinearGradient(22, 33, 234, 33);
    hpGrad.addColorStop(0, hpPct < 0.3 ? '#dc2626' : '#22c55e');
    hpGrad.addColorStop(1, hpPct < 0.3 ? '#f97316' : '#84cc16');
    ctx.fillStyle = hpGrad;
    ctx.fillRect(22, 33, 212 * hpPct, 14);
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(22, 33, 212, 14);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`HP ${p.hp}/${p.maxHp}`, 27, 44);

    const ragePct = Math.max(0, Math.min(1, p.rage / 100));
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(22, 52, 212, 12);
    const rGrad = ctx.createLinearGradient(22, 52, 234, 52);
    rGrad.addColorStop(0, '#f59e0b');
    rGrad.addColorStop(1, '#ef4444');
    ctx.fillStyle = rGrad;
    ctx.fillRect(22, 52, 212 * ragePct, 12);
    ctx.strokeRect(22, 52, 212, 12);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 9px sans-serif';
    ctx.fillText(p.rageActive ? 'RAGE MAX!!' : `RAGE ${Math.floor(p.rage)}%`, 27, 61);
    ctx.restore();

    if (this.lastHitEnemy && this.lastHitTimer > 0) {
      const e = this.lastHitEnemy;
      ctx.save();
      ctx.fillStyle = 'rgba(15, 12, 24, 0.78)';
      ctx.strokeStyle = e.isBoss ? '#facc15' : '#f43f5e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(STAGE_W - 224, 10, 212, 46, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = e.isBoss ? '#facc15' : '#fda4af';
      ctx.font = '900 13px Impact, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(e.name, STAGE_W - 214, 27);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`KILLS: ${this.kills}`, STAGE_W - 22, 27);

      const ePct = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(STAGE_W - 214, 33, 192, 13);
      ctx.fillStyle = e.isBoss ? '#f59e0b' : '#ef4444';
      ctx.fillRect(STAGE_W - 214, 33, 192 * ePct, 13);
      ctx.strokeStyle = '#000';
      ctx.strokeRect(STAGE_W - 214, 33, 192, 13);
      ctx.restore();
    }

    if (this.combo >= 2) {
      ctx.save();
      ctx.translate(78, STAGE_H - 42);
      ctx.scale(this.comboScale, this.comboScale);
      ctx.font = 'italic 900 34px Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#000';
      ctx.strokeText(`${this.combo} HITS!`, 0, 0);
      ctx.fillStyle = this.combo >= 10 ? '#ef4444' : '#facc15';
      ctx.fillText(`${this.combo} HITS!`, 0, 0);
      ctx.restore();
    }

    if (this.goArrowTimer > 0 && Math.floor(this.goArrowTimer / 8) % 2 === 0) {
      if (this.goArrowClip) {
        this.goArrowClip.x = 520;
        this.goArrowClip.y = 95;
        this.goArrowClip.render(ctx);
      } else {
        ctx.save();
        ctx.fillStyle = '#facc15';
        ctx.font = '900 32px Impact, sans-serif';
        ctx.fillText('GO ->', 530, 100);
        ctx.restore();
      }
    }

    if (this.bannerTimer > 0 && this.bannerText) {
      const alpha = Math.min(1, this.bannerTimer / 18);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.beginPath();
      ctx.roundRect(STAGE_W / 2 - 190, 84, 380, 34, 8);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.font = '900 17px "Microsoft YaHei", Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.bannerText, STAGE_W / 2, 107);
      ctx.restore();
    }
  }
}
