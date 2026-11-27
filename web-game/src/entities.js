/**
 * Core gameplay entities: Player (dude), Enemies (kid, sunchips, boss1),
 * Interactive Props (horse/spring-cat, propane, trash, bball, soccerball, medkit), and FX.
 */

import { KID_TINTS } from './waves.js';

export const WORLD_MIN_Y = 205;
export const WORLD_MAX_Y = 395;
export const GRAVITY = 1.25;

// Attack frame data for Player (30fps SWF frame timing)
export const ATTACK_DATA = {
  punch1_1:   { dmg: 10, rangeX: 78, rangeY: 36, hitFrame: 3, cancelFrame: 5, knockX: 3.5, launchZ: 0,    heavy: false, rage: 5,  nextLight: 'punch1_2', nextHeavy: 'punch2_1' },
  punch1_2:   { dmg: 12, rangeX: 82, rangeY: 36, hitFrame: 3, cancelFrame: 6, knockX: 4.0, launchZ: 0,    heavy: false, rage: 6,  nextLight: 'punch1_3', nextHeavy: 'uppercut' },
  punch1_3:   { dmg: 14, rangeX: 85, rangeY: 38, hitFrame: 4, cancelFrame: 6, knockX: 5.5, launchZ: 0,    heavy: false, rage: 7,  nextLight: 'punch1_4', nextHeavy: 'uppercut' },
  punch1_4:   { dmg: 22, rangeX: 95, rangeY: 42, hitFrame: 6, cancelFrame: 13, knockX: 13.0, launchZ: 11.5, heavy: true,  rage: 11, nextLight: null,       nextHeavy: null },
  punch2_1:   { dmg: 18, rangeX: 88, rangeY: 40, hitFrame: 5, cancelFrame: 9, knockX: 6.5, launchZ: 4.5,  heavy: true,  rage: 9,  nextLight: 'punch1_3', nextHeavy: 'punch2_2' },
  punch2_2:   { dmg: 22, rangeX: 92, rangeY: 42, hitFrame: 5, cancelFrame: 9, knockX: 8.5, launchZ: 7.5,  heavy: true,  rage: 10, nextLight: 'jugglehit1', nextHeavy: 'punch2_3' },
  punch2_3:   { dmg: 32, rangeX: 104, rangeY: 46, hitFrame: 7, cancelFrame: 15, knockX: 16.0, launchZ: 14.0, heavy: true, rage: 14, nextLight: null,       nextHeavy: null },
  uppercut:   { dmg: 20, rangeX: 88, rangeY: 44, hitFrame: 5, cancelFrame: 10, knockX: 4.0, launchZ: 17.5, heavy: true,  rage: 11, nextLight: 'jugglehit1', nextHeavy: 'jugglehit2' },
  jugglehit1: { dmg: 14, rangeX: 92, rangeY: 44, hitFrame: 5, cancelFrame: 9, knockX: 3.5, launchZ: 12.0, heavy: false, rage: 8,  nextLight: 'jugglehit2', nextHeavy: 'jugglehit3' },
  jugglehit2: { dmg: 16, rangeX: 94, rangeY: 44, hitFrame: 4, cancelFrame: 7, knockX: 4.5, launchZ: 12.5, heavy: false, rage: 9,  nextLight: 'jugglehit3', nextHeavy: 'jugglehit3' },
  jugglehit3: { dmg: 28, rangeX: 105, rangeY: 48, hitFrame: 6, cancelFrame: 14, knockX: 17.0, launchZ: 11.0, heavy: true, rage: 13, nextLight: null,       nextHeavy: null },
  dashpunch:  { dmg: 24, rangeX: 98, rangeY: 44, hitFrame: 4, cancelFrame: 10, knockX: 15.0, launchZ: 11.0, heavy: true, rage: 12, nextLight: null,       nextHeavy: null },
  dashslam:   { dmg: 30, rangeX: 110, rangeY: 50, hitFrame: 6, cancelFrame: 15, knockX: 16.5, launchZ: 14.5, heavy: true, rage: 14, nextLight: null,      nextHeavy: null },
  crazy:      { dmg: 12, rangeX: 96, rangeY: 46, hitFrame: 3, cancelFrame: 11, knockX: 6.0, launchZ: 7.0,  heavy: true,  rage: 5,  multiHit: [3, 7, 11], nextLight: null, nextHeavy: null },
  grabhit1:   { dmg: 14, rangeX: 70, rangeY: 40, hitFrame: 5, cancelFrame: 10, knockX: 0,   launchZ: 0,    heavy: false, rage: 7 },
  grabhit2:   { dmg: 18, rangeX: 70, rangeY: 40, hitFrame: 5, cancelFrame: 10, knockX: 0,   launchZ: 0,    heavy: true,  rage: 9 },
};

export class FXEntity {
  constructor(lib, type, x, y, z = 0, scaleX = 1, scaleY = 1) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.type = type;
    this.dead = false;
    this.mc = lib.createMovieClip('fx');
    if (this.mc) {
      this.mc.gotoAndStop(type);
      this.mc.scaleX = scaleX;
      this.mc.scaleY = scaleY;
      for (const entry of this.mc.displayList.values()) {
        if (entry.mc) entry.mc.loop = false;
      }
    } else {
      this.dead = true;
    }
    this.age = 0;
  }

  update() {
    if (this.dead) return;
    this.age++;
    this.mc.advanceChildren();
    const info = this.mc.getPrimaryChildFrame();
    if (this.age > 2 && (info.frame >= info.total - 1 || this.age > 95)) {
      this.dead = true;
    }
  }

  render(ctx) {
    if (this.dead || !this.mc) return;
    this.mc.x = this.x;
    this.mc.y = this.y - this.z;
    this.mc.render(ctx);
  }
}

export class PropEntity {
  constructor(lib, type, x, y) {
    this.type = type;
    this.x = x;
    this.y = y;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.hp = type === 'propane' ? 25 : 40;
    this.dead = false;
    this.heldBy = null;
    this.thrown = false;
    this.throwOwner = null;
    this.hitSet = new Set();

    // Spring-cat ("horse" / object5) state matching original f_SetHorse & f_PunchHorse
    this.riderHitsLeft = type === 'horse' ? 3 : 0;
    this.shakeTimer = 0;
    this.flashTimer = 0;

    this.shadow = lib.createMovieClip('shadow');
    if (this.shadow) {
      const s = type === 'horse' ? 0.95 : 0.7;
      this.shadow.scaleX = s;
      this.shadow.scaleY = s;
    }

    if (type === 'horse') {
      this.mc = lib.createMovieClip(1645);
      if (this.mc) this.mc.gotoAndStop('idle');
    } else if (type === 'medkit') {
      this.mc = lib.createMovieClip(1731);
    } else if (type === 'bball' || type === 'soccerball') {
      this.mc = lib.createMovieClip(1717);
      if (this.mc) this.mc.gotoAndStop('stand');
    } else {
      this.mc = lib.createMovieClip(1663);
      if (this.mc) this.mc.gotoAndStop('stand');
    }
  }

  update(game) {
    if (this.dead) return;
    if (this.mc) this.mc.advanceChildren();
    if (this.flashTimer > 0) this.flashTimer--;

    // Spring-cat rider rocking & recovery
    if (this.type === 'horse') {
      if (this.shakeTimer > 0) {
        this.shakeTimer--;
        if (this.shakeTimer === 0 && this.mc) {
          this.mc.gotoAndStop('idle');
        }
      }
      return;
    }

    if (this.heldBy) {
      this.x = this.heldBy.x + this.heldBy.facing * 12;
      this.y = this.heldBy.y;
      this.z = 66;
      return;
    }

    // Medkit pickup check
    if (this.type === 'medkit') {
      const p = game.player;
      if (p && !p.dead && Math.abs(p.x - this.x) < 42 && Math.abs(p.y - this.y) < 32) {
        p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.6));
        game.audio.playSfx('sound_advance.wav', 0.9);
        game.spawnFX('shockwave', this.x, this.y, 20, 0.7, 0.7);
        game.showBanner('HP RESTORED +60%!');
        this.dead = true;
      }
      return;
    }

    if (this.z > 0 || Math.abs(this.vx) > 0.2 || Math.abs(this.vy) > 0.2 || Math.abs(this.vz) > 0.2) {
      this.x += this.vx;
      this.y = Math.max(WORLD_MIN_Y, Math.min(WORLD_MAX_Y, this.y + this.vy));
      this.z += this.vz;
      this.vz -= GRAVITY;

      if (this.thrown || Math.abs(this.vx) > 5) {
        for (const e of game.enemies) {
          if (e.dead || this.hitSet.has(e)) continue;
          if (Math.abs(e.x - this.x) < 48 && Math.abs(e.y - this.y) < 36 && Math.abs(e.z - this.z) < 60) {
            this.hitSet.add(e);
            if (this.type === 'propane') {
              this.explode(game);
              return;
            }
            const dir = this.vx >= 0 ? 1 : -1;
            e.takeHit(game, {
              dmg: 28,
              knockX: dir * 13,
              launchZ: 12,
              heavy: true,
              fromPlayer: true,
            });
            this.vx *= -0.35;
            this.vz = 6;
          }
        }
      }

      if (this.z <= 0) {
        this.z = 0;
        if (this.type === 'propane' && (this.thrown || Math.abs(this.vz) > 8)) {
          this.explode(game);
          return;
        }
        if (Math.abs(this.vz) > 4.5) {
          this.vz = -this.vz * (this.type === 'bball' || this.type === 'soccerball' ? 0.68 : 0.35);
          this.vx *= 0.7;
          this.vy *= 0.7;
          if (this.type === 'bball' || this.type === 'soccerball') {
            game.audio.playSfx('sound_bball_bounce.wav', 0.65);
          } else {
            game.audio.playGround();
          }
        } else {
          this.vz = 0;
          this.vx *= 0.75;
          this.vy *= 0.75;
          if (Math.abs(this.vx) < 0.4) {
            this.vx = 0;
            this.vy = 0;
            this.thrown = false;
            this.hitSet.clear();
          }
        }
      }
    }
  }

  onStruck(game, dir, heavy) {
    if (this.dead || this.type === 'medkit') return;

    // Authentic spring-cat (f_PunchHorse & f_HorseKid): shakes violently and launches rider off!
    if (this.type === 'horse') {
      this.flashTimer = 4;
      this.shakeTimer = 58;
      if (this.mc) {
        this.mc.gotoAndStop('shake');
        const bodyMc = this.mc.getChildByName('body');
        if (bodyMc) bodyMc.gotoAndPlay(1);
      }
      game.spawnFX(heavy ? 'impact3' : 'impact1', this.x + (Math.random() - 0.5) * 18, this.y, 44, 1.05, 1.05);
      game.shake(heavy ? 8 : 5, 5);

      if (this.riderHitsLeft > 0) {
        this.riderHitsLeft -= heavy ? 2 : 1;
        game.score += heavy ? 30 : 15;
        game.combo++;
        if (game.combo > game.maxCombo) game.maxCombo = game.combo;
        game.comboTimer = 75;
        game.comboScale = 1.35;

        if (this.riderHitsLeft <= 0) {
          // Hide the static rider on the cat (sp1635 -> blank frame 1) & launch real kid enemy!
          if (this.mc) this.mc.setSubClipFrame(1635, 1);
          const launchedKid = new EnemyEntity(game.lib, {
            type: 'normal',
            x: this.x,
            y: this.y,
            name: 'CAT RIDER',
          });
          launchedKid.z = 38;
          launchedKid.state = 'juggle';
          launchedKid.vx = dir * 13.5;
          launchedKid.vy = (Math.random() - 0.5) * 2;
          launchedKid.vz = 16.0;
          launchedKid.facing = -dir;
          launchedKid.hp = 45;
          launchedKid.setAnim('juggle1');
          game.enemies.push(launchedKid);
          game.lastHitEnemy = launchedKid;
          game.lastHitTimer = 150;
          game.audio.playHardPunch();
          game.audio.playSfx('sound_evildie.wav', 0.65, 1.2);
          game.spawnFX('shockwave', this.x, this.y, 35, 0.85, 0.85);
          game.showBanner('把骑摇摇猫的小朋友揍飞啦!');
        } else {
          game.audio.playPunch();
        }
      } else {
        game.audio.playSfx('sound_GoodSmack1.wav', 0.75);
      }
      return;
    }

    this.hp -= heavy ? 18 : 10;
    this.vx = dir * (heavy ? 14 : 9);
    this.vz = heavy ? 10 : 7;
    this.thrown = true;
    this.hitSet.clear();
    if (this.type === 'propane' && this.hp <= 0) {
      this.explode(game);
    } else if (this.type === 'bball' || this.type === 'soccerball') {
      game.audio.playSfx('sound_bball_bounce.wav', 0.85);
    } else {
      game.audio.playPunch();
    }
  }

  explode(game) {
    if (this.dead) return;
    this.dead = true;
    game.audio.playExplosion();
    game.shake(18, 14);
    game.spawnFX('explosion1', this.x, this.y, 10, 1.15, 1.15);
    game.spawnFX('shockwave', this.x, this.y, 5, 1.2, 1.2);
    for (const e of game.enemies) {
      if (e.dead) continue;
      const dx = e.x - this.x;
      const dy = e.y - this.y;
      const dist = Math.hypot(dx, dy * 1.6);
      if (dist < 175) {
        const dir = dx >= 0 ? 1 : -1;
        e.takeHit(game, { dmg: 65, knockX: dir * 18, launchZ: 17, heavy: true, fromPlayer: true });
      }
    }
  }

  render(ctx) {
    if (this.dead) return;
    if (this.shadow) {
      const baseS = this.type === 'horse' ? 0.95 : 0.7;
      const s = Math.max(0.3, baseS - this.z * 0.003);
      this.shadow.x = this.x;
      this.shadow.y = this.y;
      this.shadow.scaleX = s;
      this.shadow.scaleY = s;
      this.shadow.render(ctx);
    }
    if (this.mc) {
      this.mc.x = this.x;
      this.mc.y = this.y - this.z;
      this.mc.cx = this.flashTimer > 0 ? [1, 1, 1, 1, 120, 120, 120, 0] : null;
      this.mc.render(ctx);
    }
    if (this.type === 'propane') {
      ctx.save();
      ctx.fillStyle = '#ff3b30';
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(this.x - 14, this.y - this.z - 42, 28, 38, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd60a';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TNT', this.x, this.y - this.z - 19);
      ctx.restore();
    } else if (this.type === 'bball' || this.type === 'soccerball') {
      ctx.save();
      ctx.fillStyle = this.type === 'bball' ? '#f97316' : '#f8fafc';
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.x, this.y - this.z - 14, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}

export class EnemyEntity {
  constructor(lib, cfg) {
    this.type = cfg.type || 'normal';
    this.name = cfg.name || 'KID';
    this.x = cfg.x;
    this.y = cfg.y;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.facing = -1;
    this.dead = false;
    this.removeTimer = 0;
    this.state = this.type === 'sandbox' ? 'sandbox' : (this.type === 'atv' ? 'atv' : 'walk');
    this.stateTimer = 0;
    this.attackCooldown = 28 + Math.floor(Math.random() * 35);
    this.flashTimer = 0;
    this.bounceCount = 0;
    this.isThrown = false;
    this.thrownHitSet = new Set();

    // Fluid 3-phase attack & procedural squash/stretch animation state
    this.attackPhase = null;     // 'windup' | 'active' | 'recover'
    this.attackMove = null;      // e.g. 'lunge', 'slide', 'ninja_leap', 'helmet_charge', 'punch1', 'crazy', 'boss_combo'
    this.attackFrame = 0;
    this.attackHitDone = false;
    this.attackMultiDone = new Set();
    this.bossComboStep = 0;
    this.animTilt = 0;           // degrees lean for dynamic motion
    this.animSquashX = 1;
    this.animSquashY = 1;
    this.telegraphGlow = 0;      // 0..1 attack warning tint

    const stats = {
      normal:   { hp: 65,  speed: 3.2, dmg: 7,  sprite: 'kid',      scale: 1.0 },
      sandbox:  { hp: 50,  speed: 2.8, dmg: 6,  sprite: 'kid',      scale: 1.0 },
      soccer:   { hp: 80,  speed: 4.5, dmg: 10, sprite: 'kid',      scale: 1.0 },
      ninja:    { hp: 90,  speed: 5.0, dmg: 12, sprite: 'kid',      scale: 1.0 },
      helmet:   { hp: 115, speed: 3.7, dmg: 15, sprite: 'kid',      scale: 1.05 },
      atv:      { hp: 100, speed: 9.2, dmg: 16, sprite: 'kid',      scale: 1.05 },
      sunchips: { hp: 320, speed: 4.0, dmg: 16, sprite: 'sunchips', scale: 1.05 },
      boss1:    { hp: 520, speed: 4.4, dmg: 20, sprite: 'boss1',    scale: 1.12 },
    }[this.type] || { hp: 65, speed: 3.2, dmg: 7, sprite: 'kid', scale: 1.0 };

    this.maxHp = stats.hp;
    this.hp = stats.hp;
    this.speed = stats.speed;
    this.dmg = stats.dmg;
    this.baseScale = stats.scale;
    this.isBoss = this.type === 'boss1' || this.type === 'sunchips';

    this.mc = lib.createMovieClip(stats.sprite);
    this.shadow = lib.createMovieClip('shadow');
    this.tint = this.isBoss ? null : KID_TINTS[Math.floor(Math.random() * KID_TINTS.length)];

    // Pin kid shirt (cid 501) and hat/hair (cid 529) to fixed frames so NPCs never flicker outfits
    if (stats.sprite === 'kid' && this.mc) {
      let shirtFrame = Math.floor(Math.random() * 35);
      let hatFrame = Math.floor(Math.random() * 19);
      if (this.type === 'soccer') {
        shirtFrame = 36 + Math.floor(Math.random() * 8);
        hatFrame = Math.floor(Math.random() * 10);
      } else if (this.type === 'ninja') {
        shirtFrame = 45 + Math.floor(Math.random() * 10);
        hatFrame = 19 + Math.floor(Math.random() * 4);
      } else if (this.type === 'helmet') {
        shirtFrame = 36 + Math.floor(Math.random() * 7);
        hatFrame = 23 + Math.floor(Math.random() * 2);
      }
      this.mc.setSubClipFrame(501, shirtFrame);
      this.mc.setSubClipFrame(529, hatFrame);
    }

    this.setAnim(this._walkAnim());
    if (this.type === 'sandbox') this.setAnim('sandbox');
    if (this.type === 'atv') this.setAnim('atv');
  }

  _walkAnim() {
    // Always use 'walk' so leg-cycling child animation plays smoothly for all kid variants
    return 'walk';
  }

  setAnim(label) {
    if (!this.mc) return;
    if (this.mc.hasLabel(label)) {
      this.mc.gotoAndStop(label);
    } else if (this.mc.hasLabel('stand')) {
      this.mc.gotoAndStop('stand');
    }
  }

  _resetMotionStyle() {
    this.animTilt = 0;
    this.animSquashX = 1;
    this.animSquashY = 1;
    this.telegraphGlow = 0;
  }

  takeHit(game, { dmg, knockX, launchZ, heavy, fromPlayer }) {
    if (this.dead) return;
    this._resetMotionStyle();

    if (this.type === 'atv' && this.state === 'atv') {
      game.audio.playExplosion();
      game.shake(12, 10);
      game.spawnFX('atv_explode', this.x, this.y, 12, 1.0, 1.0);
      this.type = 'normal';
      this.state = 'juggle';
      this.hp = Math.max(0, this.hp - dmg * 1.4);
      this.vx = knockX * 1.1;
      this.vz = Math.max(launchZ, 13);
      this.setAnim('juggle1');
      if (fromPlayer) game.registerHit(this, dmg, heavy);
      return;
    }

    this.hp = Math.max(0, this.hp - dmg);
    this.flashTimer = 4;
    this.bounceCount = 0;

    if (fromPlayer) {
      game.registerHit(this, dmg, heavy);
    }

    const fxType = heavy ? (game.player.rageActive ? 'rageimpact' : 'impact3') : (Math.random() < 0.5 ? 'impact1' : 'impact2');
    game.spawnFX(fxType, this.x + (Math.random() - 0.5) * 16, this.y, this.z + 36, heavy ? 1.15 : 0.9, heavy ? 1.15 : 0.9);
    if (heavy) {
      game.spawnFX(Math.random() < 0.5 ? 'blood1' : 'blood2', this.x, this.y, this.z + 34, 0.9, 0.9);
    }

    // Boss super armor occasionally on light hits mid-attack
    if (this.isBoss && !heavy && this.state === 'attack' && this.hp > 0 && Math.random() < 0.5) {
      return;
    }

    if (this.hp <= 0 || launchZ > 0 || this.z > 0) {
      this.state = 'juggle';
      this.attackPhase = null;
      this.vx = knockX;
      this.vy = (Math.random() - 0.5) * 1.2;
      this.vz = Math.max(launchZ, this.hp <= 0 ? 11.5 : 8.5);
      this.setAnim('juggle1');
      if (this.hp <= 0) {
        game.audio.playSfx('sound_evildie.wav', 0.75, 0.9 + Math.random() * 0.25);
      }
    } else {
      this.state = 'hit';
      this.attackPhase = null;
      this.stateTimer = heavy ? 16 : 11;
      this.vx = knockX * 0.65;
      const hitLabels = ['hit1', 'hit2', 'hit3', 'hit4'];
      this.setAnim(hitLabels[Math.floor(Math.random() * hitLabels.length)]);
    }
  }

  _beginAttack(game) {
    this.state = 'attack';
    this.attackFrame = 0;
    this.attackHitDone = false;
    this.attackMultiDone.clear();
    this.attackPhase = 'windup';

    if (this.type === 'soccer') {
      this.attackMove = 'slide';
      this.setAnim('walk');
    } else if (this.type === 'ninja') {
      this.attackMove = 'ninja_leap';
      this.setAnim('ninjajump');
    } else if (this.type === 'helmet') {
      this.attackMove = 'helmet_charge';
      this.setAnim('helmetattack');
    } else if (this.type === 'sunchips') {
      const r = Math.random();
      if (r < 0.35) {
        this.attackMove = 'sc_crazy';
        this.setAnim('crazy');
      } else if (r < 0.7) {
        this.attackMove = 'sc_punch1';
        this.setAnim('punch1');
      } else {
        this.attackMove = 'sc_punch2';
        this.setAnim('punch2');
      }
      this.attackPhase = 'active';
      game.audio.playSwing(true);
    } else if (this.type === 'boss1') {
      if (Math.random() < 0.35) {
        this.attackMove = 'boss_heavy';
        this.setAnim('punch4');
      } else {
        this.attackMove = 'boss_combo';
        this.bossComboStep = 1;
        this.setAnim('punch1');
      }
      this.attackPhase = 'active';
      game.audio.playSwing(true);
    } else {
      // Normal / Sandbox kid: dynamic windup + forward flying lunge punch!
      this.attackMove = 'kid_lunge';
      this.setAnim('walk');
    }
  }

  _finishAttack() {
    this.state = 'walk';
    this.attackPhase = null;
    this.attackMove = null;
    this.vx = 0;
    this.vy = 0;
    this._resetMotionStyle();
    this.attackCooldown = this.isBoss ? 26 : 38 + Math.floor(Math.random() * 26);
    this.setAnim(this._walkAnim());
  }

  _tryHitPlayer(game, reachX, reachY, dmg, knockX, launchZ) {
    const player = game.player;
    if (!player || player.dead) return false;
    const dx = (player.x - this.x) * this.facing;
    const dy = Math.abs(player.y - this.y);
    if (dx >= -26 && dx <= reachX && dy <= reachY && Math.abs(player.z - this.z) < 48) {
      player.takeHit(game, dmg, this.facing * knockX, launchZ);
      return true;
    }
    return false;
  }

  _updateAttack(game) {
    this.attackFrame++;
    const f = this.attackFrame;

    // 1. Normal / Sandbox Kid: Windup lean-back -> Energetic forward lunge attack -> Smooth recover
    if (this.attackMove === 'kid_lunge') {
      if (f <= 8) {
        // Windup: crouch & pull back with warning flash
        const t = f / 8;
        this.x -= this.facing * 1.1;
        this.animTilt = -14 * t;
        this.animSquashX = 1 - 0.14 * t;
        this.animSquashY = 1 + 0.10 * t;
        this.telegraphGlow = t * 0.85;
        if (f === 8) {
          game.audio.playSwing(false);
          game.spawnFX('dust1', this.x, this.y, 0, 0.55, 0.55);
          this.vz = 4.2; // little energetic hop into the punch!
        }
      } else if (f <= 20) {
        // Active forward lunge
        const t = (f - 8) / 12;
        this.x += this.facing * (8.5 * (1 - t * 0.55));
        this.z = Math.max(0, this.z + this.vz);
        this.vz -= 0.85;
        this.animTilt = 18 * (1 - t * 0.4);
        this.animSquashX = 1.18 - 0.18 * t;
        this.animSquashY = 0.88 + 0.12 * t;
        this.telegraphGlow = Math.max(0, 0.6 - t);
        if (!this.attackHitDone && f >= 11 && f <= 16) {
          if (this._tryHitPlayer(game, 64, 34, this.dmg, 6.5, 0)) {
            this.attackHitDone = true;
          }
        }
      } else if (f <= 28) {
        // Smooth recovery
        this.z = 0;
        const t = (f - 20) / 8;
        this.animTilt = 10 * (1 - t);
        this.animSquashX = 1;
        this.animSquashY = 1;
        this.telegraphGlow = 0;
      } else {
        this._finishAttack();
      }
      return;
    }

    // 2. Soccer Kid: Crouch windup -> High-speed sliding tackle with dust trail -> Stand up
    if (this.attackMove === 'slide') {
      if (f <= 9) {
        const t = f / 9;
        this.x -= this.facing * 0.8;
        this.animTilt = -10 * t;
        this.animSquashX = 1 + 0.1 * t;
        this.animSquashY = 1 - 0.15 * t;
        this.telegraphGlow = t * 0.8;
        if (f === 9) {
          this.setAnim('soccerslide');
          game.audio.playSwing(false);
          game.spawnFX('dust1', this.x, this.y, 0, 0.75, 0.75);
        }
      } else if (f <= 25) {
        const t = (f - 9) / 16;
        const slideSpeed = 12.2 * (1 - t * 0.65);
        this.x += this.facing * slideSpeed;
        this.animTilt = 6;
        this.animSquashX = 1.08;
        this.animSquashY = 0.94;
        this.telegraphGlow = 0;
        if (f % 5 === 0) {
          game.spawnFX('dust1', this.x - this.facing * 18, this.y, 0, 0.5, 0.5);
        }
        if (!this.attackHitDone && f >= 11 && f <= 21) {
          if (this._tryHitPlayer(game, 72, 34, this.dmg, 9.5, 6.5)) {
            this.attackHitDone = true;
          }
        }
      } else if (f <= 34) {
        const t = (f - 25) / 9;
        this.x += this.facing * (2.0 * (1 - t));
        this.animTilt = 6 * (1 - t);
        this.animSquashX = 1;
        this.animSquashY = 1;
      } else {
        this._finishAttack();
      }
      return;
    }

    // 3. Ninja Kid: Crouch -> High Leap (ninjajump) -> Aerial Spin (ninjaspin) -> Diving Kick (ninjakick)!
    if (this.attackMove === 'ninja_leap') {
      if (f <= 7) {
        const t = f / 7;
        this.animSquashX = 1 + 0.15 * t;
        this.animSquashY = 1 - 0.22 * t;
        this.telegraphGlow = t * 0.9;
        if (f === 7) {
          this.vz = 14.5;
          this.vx = this.facing * 6.5;
          game.audio.playSwing(false);
          game.spawnFX('dust1', this.x, this.y, 0, 0.7, 0.7);
        }
      } else if (this.attackPhase !== 'recover') {
        this.telegraphGlow = 0;
        this.animSquashX = 1;
        this.animSquashY = 1;
        this.x += this.vx;
        this.z += this.vz;
        this.vz -= 1.05;

        if (f === 12) {
          this.setAnim('ninjaspin');
        } else if (this.vz < 1.5 && this.attackPhase !== 'dive') {
          this.attackPhase = 'dive';
          this.setAnim('ninjakick');
          this.vx = this.facing * 10.5;
          game.audio.playSwing(true);
        }

        if (this.attackPhase === 'dive') {
          this.animTilt = 14;
          if (!this.attackHitDone) {
            if (this._tryHitPlayer(game, 74, 38, this.dmg, 10.0, 6.0)) {
              this.attackHitDone = true;
            }
          }
        }

        if (this.z <= 0) {
          this.z = 0;
          this.vz = 0;
          this.vx = 0;
          this.attackPhase = 'recover';
          this.stateTimer = 8;
          this.animTilt = 0;
          this.setAnim('stand');
          game.spawnFX('dust2', this.x, this.y, 0, 0.65, 0.65);
        }
      } else {
        this.stateTimer--;
        this.animSquashX = 1.1 * (this.stateTimer / 8) + (1 - this.stateTimer / 8);
        this.animSquashY = 0.9 * (this.stateTimer / 8) + (1 - this.stateTimer / 8);
        if (this.stateTimer <= 0) this._finishAttack();
      }
      return;
    }

    // 4. Helmet Kid: Bull-charge windup with shake & dust -> Full-speed headbutt charge -> Skid stop
    if (this.attackMove === 'helmet_charge') {
      if (f <= 15) {
        const t = f / 15;
        this.animTilt = -8 + Math.sin(f * 2.2) * 3;
        this.animSquashX = 1 - 0.12 * t;
        this.animSquashY = 1 + 0.08 * t;
        this.telegraphGlow = 0.5 + 0.5 * Math.sin(f * 0.9);
        if (f % 5 === 0) {
          game.spawnFX('dust1', this.x - this.facing * 16, this.y, 0, 0.6, 0.6);
        }
        if (f === 15) {
          game.audio.playSwing(true);
        }
      } else if (f <= 33) {
        const t = (f - 15) / 18;
        this.x += this.facing * (12.0 * (1 - t * 0.3));
        this.animTilt = 16;
        this.animSquashX = 1.12;
        this.animSquashY = 0.92;
        this.telegraphGlow = 0.35;
        if (f % 4 === 0) {
          game.spawnFX('dust1', this.x - this.facing * 20, this.y, 0, 0.65, 0.65);
        }
        if (!this.attackHitDone) {
          if (this._tryHitPlayer(game, 72, 38, this.dmg, 13.0, 9.0)) {
            this.attackHitDone = true;
          }
        }
      } else if (f <= 44) {
        const t = (f - 33) / 11;
        this.x += this.facing * (4.0 * (1 - t));
        this.animTilt = 12 * (1 - t);
        this.animSquashX = 1;
        this.animSquashY = 1;
        this.telegraphGlow = 0;
      } else {
        this._finishAttack();
      }
      return;
    }

    // 5. Mini-Boss SunChips: Full authentic SWF animation lengths!
    if (this.attackMove === 'sc_punch1') {
      // sp571 has 33 frames
      if (f === 12) this.x += this.facing * 10;
      if (f === 15 && !this.attackHitDone) {
        this.attackHitDone = true;
        this.x += this.facing * 12;
        game.audio.playSwing(true);
        this._tryHitPlayer(game, 92, 42, this.dmg + 4, 13, 9);
      }
      if (f >= 32) this._finishAttack();
      return;
    }
    if (this.attackMove === 'sc_punch2') {
      // sp579 has 17 frames
      if (f >= 5 && f <= 9) this.x += this.facing * 4.5;
      if (f === 8 && !this.attackHitDone) {
        this.attackHitDone = true;
        this._tryHitPlayer(game, 88, 38, this.dmg, 10, 5);
      }
      if (f >= 17) this._finishAttack();
      return;
    }
    if (this.attackMove === 'sc_crazy') {
      // Sustained whirling charge with 3 hit frames
      this.x += this.facing * 5.8;
      if (f % 6 === 0) game.spawnFX('dust1', this.x, this.y, 0, 0.7, 0.7);
      for (const hf of [6, 13, 20]) {
        if (f === hf && !this.attackMultiDone.has(hf)) {
          this.attackMultiDone.add(hf);
          game.audio.playSwing(true);
          this._tryHitPlayer(game, 86, 42, 10, 7, 5);
        }
      }
      if (f >= 26) this._finishAttack();
      return;
    }

    // 6. Final Boss (boss1): 3-hit combo chain (punch1 -> punch2 -> punch3) or heavy punch4!
    if (this.attackMove === 'boss_heavy') {
      if (f <= 5) {
        this.telegraphGlow = f / 5;
      } else {
        this.telegraphGlow = 0;
        if (f <= 9) this.x += this.facing * 6.5;
      }
      if (f === 8 && !this.attackHitDone) {
        this.attackHitDone = true;
        game.shake(8, 6);
        this._tryHitPlayer(game, 102, 46, this.dmg + 6, 16, 12);
      }
      if (f >= 16) this._finishAttack();
      return;
    }
    if (this.attackMove === 'boss_combo') {
      if (this.bossComboStep === 1) {
        if (f >= 3 && f <= 7) this.x += this.facing * 4.2;
        if (f === 6 && !this.attackHitDone) {
          this.attackHitDone = true;
          this._tryHitPlayer(game, 88, 40, 12, 5, 0);
        }
        if (f >= 13) {
          this.bossComboStep = 2;
          this.attackFrame = 0;
          this.attackHitDone = false;
          this.setAnim('punch2');
          game.audio.playSwing(false);
        }
      } else if (this.bossComboStep === 2) {
        if (f >= 3 && f <= 7) this.x += this.facing * 4.8;
        if (f === 6 && !this.attackHitDone) {
          this.attackHitDone = true;
          this._tryHitPlayer(game, 92, 40, 14, 6, 0);
        }
        if (f >= 12) {
          this.bossComboStep = 3;
          this.attackFrame = 0;
          this.attackHitDone = false;
          this.setAnim('punch3');
          game.audio.playSwing(true);
        }
      } else {
        if (f >= 4 && f <= 9) this.x += this.facing * 6.0;
        if (f === 7 && !this.attackHitDone) {
          this.attackHitDone = true;
          this._tryHitPlayer(game, 98, 44, this.dmg, 14, 10);
        }
        if (f >= 15) this._finishAttack();
      }
      return;
    }

    this._finishAttack();
  }

  update(game) {
    if (this.mc) this.mc.advanceChildren();
    if (this.flashTimer > 0) this.flashTimer--;
    if (this.attackCooldown > 0) this.attackCooldown--;

    if (this.dead) {
      this.removeTimer++;
      return;
    }

    if (this.state === 'grabbed') {
      return;
    }

    // Airborne / juggling / thrown physics (only when NOT doing ninja's own aerial attack)
    if (this.state === 'juggle' || this.state === 'thrown' || (this.z > 0 && this.state !== 'attack')) {
      this.x += this.vx;
      this.y = Math.max(WORLD_MIN_Y, Math.min(WORLD_MAX_Y, this.y + this.vy));
      this.z += this.vz;
      this.vz -= GRAVITY;

      const minX = game.camX - 40;
      const maxX = game.camX + 680;
      if (this.x < minX) {
        this.x = minX;
        this.vx = Math.abs(this.vx) * 0.55;
      } else if (this.x > maxX) {
        this.x = maxX;
        this.vx = -Math.abs(this.vx) * 0.55;
      }

      if (this.isThrown && Math.abs(this.vx) > 5) {
        for (const other of game.enemies) {
          if (other === this || other.dead || this.thrownHitSet.has(other)) continue;
          if (Math.abs(other.x - this.x) < 48 && Math.abs(other.y - this.y) < 34) {
            this.thrownHitSet.add(other);
            const dir = this.vx >= 0 ? 1 : -1;
            other.takeHit(game, { dmg: 22, knockX: dir * 11, launchZ: 10, heavy: true, fromPlayer: true });
          }
        }
      }

      if (this.z <= 0) {
        this.z = 0;
        if (this.bounceCount < 1 && Math.abs(this.vz) > 7.5) {
          this.bounceCount++;
          this.vz = -this.vz * 0.42;
          this.vx *= 0.6;
          this.setAnim(this.bounceCount === 1 ? 'bounce1' : 'bounce2');
          game.audio.playGround();
          game.spawnFX('dust1', this.x, this.y, 0, 0.85, 0.85);
        } else {
          this.vz = 0;
          this.vx = 0;
          this.vy = 0;
          this.isThrown = false;
          this.thrownHitSet.clear();
          game.audio.playGround();
          game.spawnFX('dust2', this.x, this.y, 0, 0.8, 0.8);
          if (this.hp <= 0) {
            this.dead = true;
            this.state = 'down';
            this.setAnim('hitground1');
            game.onEnemyKilled(this);
          } else {
            this.state = 'down';
            this.stateTimer = 24;
            this.setAnim('hitground1');
          }
        }
      }
      return;
    }

    if (this.state === 'hit') {
      this.x += this.vx;
      this.vx *= 0.78;
      this.stateTimer--;
      if (this.stateTimer <= 0) {
        this.state = 'walk';
        this.setAnim(this._walkAnim());
      }
      return;
    }

    if (this.state === 'down') {
      this.stateTimer--;
      if (this.stateTimer <= 0) {
        this.state = 'walk';
        this.setAnim(this._walkAnim());
      }
      return;
    }

    const player = game.player;
    if (!player || player.dead) return;
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);

    if (this.state === 'sandbox') {
      if (absDx < 150) {
        this.state = 'walk';
        this.setAnim('walk');
      }
      return;
    }

    if (this.state === 'atv') {
      this.x += this.facing * this.speed;
      if (absDx < 52 && absDy < 34 && player.z < 30) {
        player.takeHit(game, this.dmg, this.facing * 12, 9);
      }
      if (this.x < game.camX - 160) {
        this.facing = 1;
        this.y = Math.max(WORLD_MIN_Y + 15, Math.min(WORLD_MAX_Y - 15, player.y));
      } else if (this.x > game.camX + 800) {
        this.facing = -1;
        this.y = Math.max(WORLD_MIN_Y + 15, Math.min(WORLD_MAX_Y - 15, player.y));
      }
      return;
    }

    if (this.state === 'attack') {
      this._updateAttack(game);
      // Keep inside active camera bounds while lunging
      this.x = Math.max(game.camX - 20, Math.min(game.camX + 660, this.x));
      return;
    }

    // Standard AI approach & attack trigger
    this.facing = dx >= 0 ? 1 : -1;
    const idealDist = this.isBoss ? 72 : 56;
    const attackRange = (this.type === 'helmet' || this.type === 'soccer' || this.type === 'ninja')
      ? 165
      : (this.isBoss ? 94 : 84);

    if (absDx <= attackRange && absDy < 28 && this.attackCooldown <= 0) {
      this._beginAttack(game);
      return;
    }

    let mx = 0, my = 0;
    if (absDx > idealDist) mx = Math.sign(dx) * this.speed;
    if (absDy > 14) my = Math.sign(dy) * (this.speed * 0.65);

    for (const other of game.enemies) {
      if (other === this || other.dead) continue;
      const ox = this.x - other.x;
      const oy = this.y - other.y;
      const d = Math.hypot(ox, oy);
      if (d > 0 && d < 36) {
        mx += (ox / d) * 1.2;
        my += (oy / d) * 0.8;
      }
    }

    this.x += mx;
    this.y = Math.max(WORLD_MIN_Y, Math.min(WORLD_MAX_Y, this.y + my));
  }

  render(ctx) {
    if (this.removeTimer > 55) return;
    const alpha = this.dead ? Math.max(0, 1 - (this.removeTimer - 20) / 35) : 1;

    if (this.shadow) {
      const s = Math.max(0.35, this.baseScale - this.z * 0.004);
      this.shadow.x = this.x;
      this.shadow.y = this.y;
      this.shadow.scaleX = s * (this.type === 'atv' ? 1.7 : 1.0);
      this.shadow.scaleY = s;
      this.shadow.cx = [1, 1, 1, alpha, 0, 0, 0, 0];
      this.shadow.render(ctx);
    }

    if (this.mc) {
      this.mc.x = this.x;
      this.mc.y = this.y - this.z;
      this.mc.scaleX = this.facing * this.baseScale * this.animSquashX;
      this.mc.scaleY = this.baseScale * this.animSquashY;
      this.mc.rotation = this.facing * this.animTilt;

      if (this.flashTimer > 0) {
        this.mc.cx = [1, 1, 1, alpha, 150, 150, 150, 0];
      } else if (this.telegraphGlow > 0.05) {
        const g = Math.round(this.telegraphGlow * 75);
        const r = Math.round(this.telegraphGlow * 95);
        const base = this.tint || [1, 1, 1, 1, 0, 0, 0, 0];
        this.mc.cx = [base[0], base[1], base[2], alpha, base[4] + r, base[5] + g, base[6], 0];
      } else if (this.tint) {
        this.mc.cx = [this.tint[0], this.tint[1], this.tint[2], alpha, this.tint[4], this.tint[5], this.tint[6], 0];
      } else {
        this.mc.cx = alpha < 1 ? [1, 1, 1, alpha, 0, 0, 0, 0] : null;
      }
      this.mc.render(ctx);
    }
  }
}

export class PlayerEntity {
  constructor(lib, x, y) {
    this.x = x;
    this.y = y;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.facing = 1;
    this.maxHp = 220;
    this.hp = 220;
    this.rage = 0;
    this.rageActive = false;
    this.rageSmokeTimer = 0;
    this.invulnTimer = 0;
    this.flashTimer = 0;
    this.dead = false;

    this.state = 'stand';
    this.attackName = null;
    this.attackFrame = 0;
    this.attackHitDone = false;
    this.attackMultiDone = new Set();
    this.grabbedEnemy = null;
    this.grabHitsLeft = 3;
    this.heldProp = null;
    this.stateTimer = 0;

    this.mc = lib.createMovieClip('dude');
    this.shadow = lib.createMovieClip('shadow');
    this.setAnim('stand');
  }

  setAnim(label) {
    if (!this.mc) return;
    if (this.mc.hasLabel(label)) {
      this.mc.gotoAndStop(label);
    }
  }

  addRage(amount, game) {
    if (this.rageActive) return;
    this.rage = Math.min(100, this.rage + amount);
    if (this.rage >= 100) {
      this.rageActive = true;
      this.state = 'powerup';
      this.stateTimer = 18;
      this.invulnTimer = 30;
      this.setAnim('powerup');
      game.audio.playSfx('sound_thunderp.wav', 1.0);
      game.audio.playBgm('music_Dad n Me GUITAR.wav');
      game.shake(14, 12);
      game.spawnFX('shockwave', this.x, this.y, 15, 1.35, 1.35);
      game.showBanner('RAGE MODE UNLEASHED!');
    }
  }

  takeHit(game, dmg, knockX, launchZ) {
    if (this.dead || this.invulnTimer > 0) return;
    if (this.rageActive) {
      this.hp = Math.max(1, this.hp - Math.round(dmg * 0.5));
      this.flashTimer = 4;
      this.invulnTimer = 14;
      game.audio.playPunch();
      return;
    }

    this.releaseGrab();
    this.dropProp();

    this.hp = Math.max(0, this.hp - dmg);
    this.flashTimer = 5;
    this.invulnTimer = 18;
    game.audio.playPunch();
    game.shake(7, 6);
    game.spawnFX('impact2', this.x, this.y, this.z + 36, 1.0, 1.0);
    game.resetCombo();

    if (this.hp <= 0) {
      this.dead = true;
      this.state = 'die';
      this.setAnim('die');
      game.audio.playSfx('sound_evildie.wav', 1.0);
      game.triggerGameOver();
      return;
    }

    if (launchZ > 0) {
      this.state = 'juggle';
      this.vx = knockX;
      this.vz = launchZ;
      this.setAnim('juggle1');
    } else {
      this.state = 'hit';
      this.stateTimer = 10;
      this.vx = knockX * 0.6;
      this.setAnim('flinch1');
    }
  }

  releaseGrab() {
    if (this.grabbedEnemy) {
      if (!this.grabbedEnemy.dead) {
        this.grabbedEnemy.state = 'walk';
        this.grabbedEnemy.setAnim(this.grabbedEnemy._walkAnim());
      }
      this.grabbedEnemy = null;
    }
  }

  dropProp() {
    if (this.heldProp) {
      this.heldProp.heldBy = null;
      this.heldProp.vz = 2;
      this.heldProp = null;
    }
  }

  startAttack(name, game) {
    this.state = 'attack';
    this.attackName = name;
    this.attackFrame = 0;
    this.attackHitDone = false;
    this.attackMultiDone.clear();
    this.setAnim(name);
    const data = ATTACK_DATA[name];
    game.audio.playSwing(data && data.heavy);
  }

  tryGrabOrPickup(game) {
    for (const prop of game.props) {
      if (prop.dead || prop.heldBy || prop.type === 'medkit' || prop.type === 'horse') continue;
      if (Math.abs(prop.x - this.x) < 58 && Math.abs(prop.y - this.y) < 38 && prop.z < 30) {
        this.heldProp = prop;
        prop.heldBy = this;
        this.state = 'carry_prop';
        this.setAnim('pickup_item');
        return true;
      }
    }
    for (const e of game.enemies) {
      if (e.dead || e.isBoss || e.type === 'atv' || e.z > 20) continue;
      if (Math.abs(e.x - this.x) < 62 && Math.abs(e.y - this.y) < 34) {
        this.grabbedEnemy = e;
        this.grabHitsLeft = 3;
        e.state = 'grabbed';
        e._resetMotionStyle();
        e.setAnim('grabbed');
        this.state = 'grab';
        this.setAnim('grab');
        game.audio.playSfx('sound_GoodSmack1.wav', 0.7);
        return true;
      }
    }
    return false;
  }

  throwGrabbedEnemy(game, fierce = false) {
    const e = this.grabbedEnemy;
    if (!e) return;
    this.grabbedEnemy = null;
    this.state = 'throw';
    this.stateTimer = 14;
    this.setAnim(fierce ? 'throw2' : 'throw');

    e.state = 'thrown';
    e.isThrown = true;
    e.thrownHitSet.clear();
    e.x = this.x + this.facing * 26;
    e.y = this.y;
    e.z = 36;
    e.vx = this.facing * (fierce ? 17.5 : 14.0);
    e.vz = fierce ? 11.5 : 8.5;
    e.hp = Math.max(0, e.hp - (fierce ? 24 : 16));
    e.setAnim(fierce ? 'thrown2' : 'thrown');
    game.audio.playSwing(true);
    game.registerHit(e, fierce ? 24 : 16, true);
  }

  throwHeldProp(game) {
    const prop = this.heldProp;
    if (!prop) return;
    this.heldProp = null;
    this.state = 'throw';
    this.stateTimer = 10;
    this.setAnim('throw_item');
    prop.heldBy = null;
    prop.thrown = true;
    prop.hitSet.clear();
    prop.x = this.x + this.facing * 24;
    prop.y = this.y;
    prop.z = 42;
    prop.vx = this.facing * 16;
    prop.vz = 7.5;
    game.audio.playSwing(true);
  }

  update(game, input) {
    if (this.mc) this.mc.advanceChildren();
    if (this.invulnTimer > 0) this.invulnTimer--;
    if (this.flashTimer > 0) this.flashTimer--;

    if (this.rageActive && !this.dead) {
      this.rage = Math.max(0, this.rage - 0.24);
      this.rageSmokeTimer++;
      if (this.rageSmokeTimer % 6 === 0) {
        game.spawnFX('ragesmoke', this.x + (Math.random() - 0.5) * 26, this.y, 18 + Math.random() * 25, 0.85, 0.85);
      }
      if (this.rage <= 0) {
        this.rageActive = false;
        game.restoreNormalBgm();
      }
    }

    if (this.dead) return;

    if (this.state === 'powerup') {
      this.stateTimer--;
      if (this.stateTimer <= 0) {
        this.state = 'stand';
        this.setAnim('stand');
      }
      return;
    }

    if (this.state === 'juggle' || this.z > 0) {
      this.x += this.vx;
      this.z += this.vz;
      this.vz -= GRAVITY;
      if (this.z <= 0) {
        this.z = 0;
        this.vx = 0;
        this.vz = 0;
        this.state = 'down';
        this.stateTimer = 16;
        this.setAnim('hitground1');
        game.audio.playGround();
      }
      this._clampWorld(game);
      return;
    }

    if (this.state === 'hit' || this.state === 'down' || this.state === 'throw') {
      this.x += this.vx;
      this.vx *= 0.8;
      this.stateTimer--;
      if (this.stateTimer <= 0) {
        this.state = 'stand';
        this.setAnim('stand');
      }
      this._clampWorld(game);
      return;
    }

    if (this.state === 'carry_prop') {
      if (!this.heldProp || this.heldProp.dead) {
        this.state = 'stand';
        this.setAnim('stand');
        return;
      }
      if (input.wasPressed('light') || input.wasPressed('heavy') || input.wasPressed('grab')) {
        this.throwHeldProp(game);
        return;
      }
      this._handleMove(input, 5.2, false, game);
      return;
    }

    if (this.state === 'grab' || this.state === 'grabhit') {
      if (!this.grabbedEnemy || this.grabbedEnemy.dead) {
        this.grabbedEnemy = null;
        this.state = 'stand';
        this.setAnim('stand');
        return;
      }
      this.grabbedEnemy.x = this.x + this.facing * 32;
      this.grabbedEnemy.y = this.y + 1;
      this.grabbedEnemy.z = 10;
      this.grabbedEnemy.facing = -this.facing;

      if (this.state === 'grabhit') {
        this.stateTimer--;
        if (this.stateTimer <= 0) {
          this.state = 'grab';
          this.setAnim('grab');
        }
        return;
      }

      if (input.wasPressed('light')) {
        this.state = 'grabhit';
        this.stateTimer = 11;
        const hName = this.grabHitsLeft % 2 === 1 ? 'grabhit1' : 'grabhit2';
        this.setAnim(hName);
        this.grabbedEnemy.setAnim(hName);
        this.grabbedEnemy.hp = Math.max(0, this.grabbedEnemy.hp - 18);
        game.audio.playPunch();
        game.spawnFX('impact2', this.grabbedEnemy.x, this.grabbedEnemy.y, 38, 1.0, 1.0);
        game.registerHit(this.grabbedEnemy, 18, false);
        this.addRage(7, game);
        this.grabHitsLeft--;
        if (this.grabHitsLeft <= 0 || this.grabbedEnemy.hp <= 0) {
          this.throwGrabbedEnemy(game, true);
        }
        return;
      }
      if (input.wasPressed('heavy') || input.wasPressed('grab')) {
        this.throwGrabbedEnemy(game, input.wasPressed('heavy'));
        return;
      }
      this._handleMove(input, 4.2, false, game);
      return;
    }

    if (this.state === 'attack') {
      this.attackFrame++;
      const data = ATTACK_DATA[this.attackName];
      const animInfo = this.mc.getPrimaryChildFrame();

      if (this.attackName === 'dashpunch' || this.attackName === 'dashslam') {
        this.x += this.facing * 7.5;
      } else if (this.attackName === 'crazy') {
        this.x += this.facing * 4.0;
      } else if (this.attackFrame <= 4) {
        this.x += this.facing * 1.6;
      }

      if (data) {
        let shouldHit = false;
        if (data.multiHit) {
          for (const hf of data.multiHit) {
            if (this.attackFrame === hf && !this.attackMultiDone.has(hf)) {
              this.attackMultiDone.add(hf);
              shouldHit = true;
            }
          }
        } else if (!this.attackHitDone && this.attackFrame >= data.hitFrame) {
          this.attackHitDone = true;
          shouldHit = true;
        }
        if (shouldHit) {
          this._performAttackHit(game, data);
        }

        if (this.attackFrame >= data.cancelFrame) {
          const buf = input.consumeBuffer();
          if (buf === 'light' && data.nextLight) {
            this.startAttack(data.nextLight, game);
            return;
          }
          if (buf === 'heavy' && data.nextHeavy) {
            this.startAttack(data.nextHeavy, game);
            return;
          }
        }
      }

      const maxFrames = Math.max(animInfo.total, data ? data.cancelFrame + 4 : 12);
      if (this.attackFrame >= maxFrames) {
        this.state = 'stand';
        this.attackName = null;
        this.setAnim('stand');
      }
      this._clampWorld(game);
      return;
    }

    const pressedLight = input.wasPressed('light');
    const pressedHeavy = input.wasPressed('heavy');
    const pressedGrab = input.wasPressed('grab');

    if (pressedLight && pressedHeavy) {
      this.startAttack('crazy', game);
      return;
    }
    if (pressedGrab) {
      if (this.tryGrabOrPickup(game)) return;
    }
    if (pressedLight) {
      this.startAttack(this.state === 'dash' ? 'dashpunch' : 'punch1_1', game);
      return;
    }
    if (pressedHeavy) {
      if (this.state === 'dash') {
        this.startAttack('dashslam', game);
      } else if (this.rageActive && Math.random() < 0.35) {
        this.startAttack('crazy', game);
      } else {
        this.startAttack('punch2_1', game);
      }
      return;
    }

    const isDashing = (input.dashDir !== 0) || input.isDown('dash');
    const speedX = isDashing ? (this.rageActive ? 14.5 : 12.8) : (this.rageActive ? 9.5 : 8.0);
    const moving = this._handleMove(input, speedX, isDashing, game);

    if (moving) {
      const targetState = isDashing ? 'dash' : 'walk';
      if (this.state !== targetState) {
        this.state = targetState;
        this.setAnim(targetState);
      }
    } else if (this.state !== 'stand') {
      this.state = 'stand';
      this.setAnim('stand');
    }
  }

  _handleMove(input, speedX, isDashing, game) {
    let mx = 0, my = 0;
    if (input.isDown('left')) { mx -= 1; this.facing = -1; }
    if (input.isDown('right')) { mx += 1; this.facing = 1; }
    if (input.isDown('up')) my -= 1;
    if (input.isDown('down')) my += 1;

    if (mx !== 0 || my !== 0) {
      this.x += mx * speedX;
      this.y = Math.max(WORLD_MIN_Y, Math.min(WORLD_MAX_Y, this.y + my * (isDashing ? 5.6 : 4.8)));
      this._clampWorld(game);
      return true;
    }
    return false;
  }

  _clampWorld(game) {
    const minX = Math.max(-680, game.camX + 26);
    const maxX = Math.min(12350, game.camX + 614);
    this.x = Math.max(minX, Math.min(maxX, this.x));
    this.y = Math.max(WORLD_MIN_Y, Math.min(WORLD_MAX_Y, this.y));
  }

  _performAttackHit(game, data) {
    const rageMult = this.rageActive ? 1.55 : 1.0;
    const dmg = Math.round(data.dmg * rageMult);
    let landed = false;

    for (const e of game.enemies) {
      if (e.dead || e.state === 'grabbed') continue;
      const dx = (e.x - this.x) * this.facing;
      const dy = Math.abs(e.y - this.y);
      if (dx >= -24 && dx <= data.rangeX && dy <= data.rangeY) {
        e.takeHit(game, {
          dmg,
          knockX: this.facing * data.knockX,
          launchZ: data.launchZ,
          heavy: data.heavy,
          fromPlayer: true,
        });
        landed = true;
      }
    }

    for (const prop of game.props) {
      if (prop.dead || prop.heldBy || prop.type === 'medkit') continue;
      const dx = (prop.x - this.x) * this.facing;
      const dy = Math.abs(prop.y - this.y);
      const extraX = prop.type === 'horse' ? 20 : 0;
      const extraY = prop.type === 'horse' ? 14 : 0;
      if (dx >= -26 && dx <= data.rangeX + extraX && dy <= data.rangeY + extraY) {
        prop.onStruck(game, this.facing, data.heavy);
        landed = true;
      }
    }

    if (landed) {
      if (data.heavy) {
        game.audio.playHardPunch();
        game.shake(9, 6);
        game.hitStop = 3;
      } else {
        game.audio.playPunch();
        game.hitStop = 1;
      }
      this.addRage(data.rage || 5, game);
    }
  }

  render(ctx) {
    if (this.shadow) {
      const s = Math.max(0.4, 1.0 - this.z * 0.004);
      this.shadow.x = this.x;
      this.shadow.y = this.y;
      this.shadow.scaleX = s * 1.1;
      this.shadow.scaleY = s;
      this.shadow.render(ctx);
    }
    if (this.mc) {
      this.mc.x = this.x;
      this.mc.y = this.y - this.z;
      this.mc.scaleX = this.facing;
      this.mc.scaleY = 1;
      if (this.flashTimer > 0) {
        this.mc.cx = [1, 1, 1, 1, 160, 40, 40, 0];
      } else if (this.rageActive) {
        const pulse = Math.sin(performance.now() * 0.02) * 28 + 38;
        this.mc.cx = [1.15, 0.85, 0.85, 1, pulse, -15, -15, 0];
      } else {
        this.mc.cx = null;
      }
      this.mc.render(ctx);
    }
  }
}
