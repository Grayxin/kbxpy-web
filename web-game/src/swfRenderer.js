/**
 * Native HTML5 Canvas 2D Vector & Timeline Renderer for extracted SWF assets.
 * Zero Flash/Ruffle dependency — renders compiled Path2D vectors, gradients,
 * bitmaps, ColorTransforms, ClipDepth masks, and nested MovieClip timelines.
 */

const IDENTITY_CX = [1, 1, 1, 1, 0, 0, 0, 0];
const IDENTITY_MAT = [1, 0, 0, 1, 0, 0];
const HIDDEN_IDS = new Set([1467]); // Invisible collision zone boxes in level1
const HIDDEN_NAMES = new Set(['zone', 'mask', 'hit', 'hit1', 'hit2', 'limit_topleft', 'limit_bottomright', 'kidline', 'goal_left', 'goal_right']);

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function concatCx(parent, child) {
  if (!parent) return child || IDENTITY_CX;
  if (!child) return parent;
  return [
    parent[0] * child[0],
    parent[1] * child[1],
    parent[2] * child[2],
    parent[3] * child[3],
    parent[0] * child[4] + parent[4],
    parent[1] * child[5] + parent[5],
    parent[2] * child[6] + parent[6],
    parent[3] * child[7] + parent[7],
  ];
}

export function rgbaWithCx(col, cx) {
  let r = col[0], g = col[1], b = col[2], a = col[3];
  if (cx && cx !== IDENTITY_CX) {
    r = clamp(Math.round(r * cx[0] + cx[4]), 0, 255);
    g = clamp(Math.round(g * cx[1] + cx[5]), 0, 255);
    b = clamp(Math.round(b * cx[2] + cx[6]), 0, 255);
    a = clamp(a * cx[3] + cx[7] / 255, 0, 1);
  }
  return `rgba(${r},${g},${b},${a.toFixed(3)})`;
}

function buildPath2D(subpaths) {
  const path = new Path2D();
  for (let i = 0; i < subpaths.length; i++) {
    const sp = subpaths[i];
    path.moveTo(sp[0], sp[1]);
    for (let j = 2; j < sp.length; j++) {
      const seg = sp[j];
      if (seg[0] === 0) {
        path.lineTo(seg[1], seg[2]);
      } else {
        path.quadraticCurveTo(seg[1], seg[2], seg[3], seg[4]);
      }
    }
  }
  return path;
}

export class SwfLibrary {
  constructor(manifest) {
    this.stage = manifest.stage;
    this.exports = manifest.exports;
    this.bitmapsMeta = manifest.bitmaps;
    this.soundsMeta = manifest.sounds;
    this.shapesData = manifest.shapes;
    this.spritesData = manifest.sprites;
    this.images = new Map();
    this.compiledShapes = new Map();
    this.onTimelineSound = null;
  }

  static async load(baseUrl = './assets') {
    const resp = await fetch(`${baseUrl}/swf_assets.json`);
    if (!resp.ok) throw new Error(`Failed to load swf_assets.json: ${resp.status}`);
    const manifest = await resp.json();
    const lib = new SwfLibrary(manifest);
    await lib.preloadBitmaps(baseUrl);
    return lib;
  }

  async preloadBitmaps(baseUrl) {
    const entries = Object.entries(this.bitmapsMeta);
    const promises = entries.map(([cid, meta]) => new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        this.images.set(Number(cid), img);
        resolve();
      };
      img.onerror = () => resolve();
      img.src = `${baseUrl}/images/${meta.f}`;
    }));
    await Promise.all(promises);
  }

  getExportId(name) {
    return this.exports[name];
  }

  getSpriteDef(cid) {
    return this.spritesData[String(cid)] || null;
  }

  getCompiledShape(cid) {
    let compiled = this.compiledShapes.get(cid);
    if (compiled !== undefined) return compiled;
    const raw = this.shapesData[String(cid)];
    if (!raw) {
      this.compiledShapes.set(cid, null);
      return null;
    }
    const groups = raw.g.map((grp) => ({
      fills: grp.f.map((fl) => ({
        style: fl.s,
        path: buildPath2D(fl.p),
      })),
      lines: grp.l.map((ln) => ({
        style: ln.s,
        path: buildPath2D(ln.p),
      })),
    }));
    compiled = { bounds: raw.b, groups };
    this.compiledShapes.set(cid, compiled);
    return compiled;
  }

  drawShape(ctx, cid, cx, isMask = false) {
    const shape = this.getCompiledShape(cid);
    if (!shape) return;

    for (let g = 0; g < shape.groups.length; g++) {
      const grp = shape.groups[g];
      for (let i = 0; i < grp.fills.length; i++) {
        const fl = grp.fills[i];
        if (isMask) {
          ctx.clip(fl.path, 'evenodd');
          continue;
        }
        const s = fl.style;
        if (s.t === 'solid') {
          ctx.fillStyle = rgbaWithCx(s.c, cx);
          ctx.fill(fl.path, 'evenodd');
        } else if (s.t === 'linear' || s.t === 'radial') {
          ctx.save();
          const m = s.m;
          // Transform gradient space [-819.2, 819.2] via matrix m
          let grad;
          if (s.t === 'linear') {
            const x0 = -819.2 * m[0] + m[4];
            const y0 = -819.2 * m[1] + m[5];
            const x1 = 819.2 * m[0] + m[4];
            const y1 = 819.2 * m[1] + m[5];
            grad = ctx.createLinearGradient(x0, y0, x1, y1);
          } else {
            const cx0 = m[4], cy0 = m[5];
            const r = Math.hypot(m[0], m[1]) * 819.2;
            grad = ctx.createRadialGradient(cx0, cy0, 0, cx0, cy0, Math.max(r, 1));
          }
          for (let k = 0; k < s.s.length; k++) {
            grad.addColorStop(s.s[k][0], rgbaWithCx(s.s[k][1], cx));
          }
          ctx.fillStyle = grad;
          ctx.fill(fl.path, 'evenodd');
          ctx.restore();
        } else if (s.t === 'bitmap') {
          const img = this.images.get(s.id);
          if (img) {
            ctx.save();
            const alpha = cx ? clamp(cx[3] + cx[7] / 255, 0, 1) : 1;
            if (alpha < 1) ctx.globalAlpha *= alpha;
            const pattern = ctx.createPattern(img, s.rep ? 'repeat' : 'no-repeat');
            if (pattern) {
              const m = s.m;
              const domMat = new DOMMatrix([m[0] / 20, m[1] / 20, m[2] / 20, m[3] / 20, m[4], m[5]]);
              pattern.setTransform(domMat);
              ctx.fillStyle = pattern;
              ctx.fill(fl.path, 'evenodd');
            }
            ctx.restore();
          }
        }
      }

      if (!isMask) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 0; i < grp.lines.length; i++) {
          const ln = grp.lines[i];
          ctx.lineWidth = ln.style.w;
          ctx.strokeStyle = rgbaWithCx(ln.style.c, cx);
          ctx.stroke(ln.path);
        }
      }
    }
  }

  createMovieClip(cidOrName) {
    const cid = typeof cidOrName === 'string' ? this.getExportId(cidOrName) : cidOrName;
    if (cid == null) return null;
    return new MovieClip(this, cid);
  }
}

export class MovieClip {
  constructor(lib, cid, frameOverrides = null) {
    this.lib = lib;
    this.cid = cid;
    this.def = lib.getSpriteDef(cid);
    this.totalFrames = this.def ? Math.max(1, this.def.fc) : 1;
    this.stopFrames = this.def && this.def.st ? new Set(this.def.st) : null;
    this.frameOverrides = frameOverrides;
    this.currentFrame = 0;
    this.playing = true;
    this.loop = true;
    this.visible = true;
    this.x = 0;
    this.y = 0;
    this.scaleX = 1;
    this.scaleY = 1;
    this.rotation = 0; // degrees
    this.cx = null; // optional ColorTransform override
    this.name = null;
    this.displayList = new Map(); // depth -> entry
    this.sortedDepths = [];
    this.childOverrides = new Map(); // name -> { cx, visible, scaleX, scaleY, frame }
    this.onFrameReached = null;

    if (this.frameOverrides && this.frameOverrides.has(this.cid)) {
      const target = Math.max(0, Math.min(this.totalFrames - 1, this.frameOverrides.get(this.cid) | 0));
      this.playing = false;
      this._seekTo(target);
    } else {
      this._applyFrame(0, true);
    }
  }

  /** Pin a descendant Sprite (by cid, e.g. 501=shirt, 529=hat) to a fixed frame across all animation states */
  setSubClipFrame(cid, frameIdx) {
    if (!this.frameOverrides) {
      this.frameOverrides = new Map();
    }
    this.frameOverrides.set(cid, frameIdx);
    this._propagateFrameOverrides(this.frameOverrides);
  }

  _propagateFrameOverrides(overrides) {
    this.frameOverrides = overrides;
    if (overrides.has(this.cid)) {
      const target = Math.max(0, Math.min(this.totalFrames - 1, overrides.get(this.cid) | 0));
      this.playing = false;
      this._seekTo(target);
    }
    for (const entry of this.displayList.values()) {
      if (entry.mc) entry.mc._propagateFrameOverrides(overrides);
    }
  }

  hasLabel(label) {
    return !!(this.def && this.def.l && label in this.def.l);
  }

  getLabelFrame(label) {
    if (!this.def || !this.def.l) return -1;
    return label in this.def.l ? this.def.l[label] : -1;
  }

  gotoAndStop(frameOrLabel) {
    const target = typeof frameOrLabel === 'string'
      ? this.getLabelFrame(frameOrLabel)
      : Math.max(0, Math.min(this.totalFrames - 1, frameOrLabel | 0));
    if (target < 0) return false;
    this.playing = false;
    this._seekTo(target);
    return true;
  }

  gotoAndPlay(frameOrLabel) {
    const target = typeof frameOrLabel === 'string'
      ? this.getLabelFrame(frameOrLabel)
      : Math.max(0, Math.min(this.totalFrames - 1, frameOrLabel | 0));
    if (target < 0) return false;
    this.playing = true;
    this._seekTo(target);
    return true;
  }

  stop() {
    this.playing = false;
  }

  play() {
    this.playing = true;
  }

  setChildColor(name, cx) {
    const ov = this.childOverrides.get(name) || {};
    ov.cx = cx;
    this.childOverrides.set(name, ov);
  }

  setChildVisible(name, vis) {
    const ov = this.childOverrides.get(name) || {};
    ov.visible = vis;
    this.childOverrides.set(name, ov);
  }

  getChildByName(name) {
    for (const entry of this.displayList.values()) {
      if (entry.name === name && entry.mc) return entry.mc;
    }
    return null;
  }

  /** Advance this clip and all child clips by 1 SWF frame (30fps tick) */
  advance() {
    if (this.playing && this.totalFrames > 1) {
      let next = this.currentFrame + 1;
      if (next >= this.totalFrames) {
        if (this.loop) {
          next = 0;
          this._seekTo(0);
        } else {
          this.playing = false;
        }
      } else {
        this._applyFrame(next, false);
      }
    }
    // Advance children
    for (const entry of this.displayList.values()) {
      if (entry.mc) entry.mc.advance();
    }
  }

  /** Advance only child clips (used when parent is stopped on an animation state label like dude 'punch1_1') */
  advanceChildren() {
    for (const entry of this.displayList.values()) {
      if (entry.mc) entry.mc.advance();
    }
  }

  /** Returns true if primary child animation has reached its last frame */
  isChildAnimDone(childName = null) {
    for (const entry of this.displayList.values()) {
      if (!entry.mc || entry.mc.totalFrames <= 1) continue;
      if (childName && entry.name !== childName) continue;
      if (entry.mc.currentFrame >= entry.mc.totalFrames - 1) return true;
    }
    return false;
  }

  getPrimaryChildFrame() {
    for (const entry of this.displayList.values()) {
      if (entry.mc && entry.mc.totalFrames > 1) {
        return { frame: entry.mc.currentFrame, total: entry.mc.totalFrames };
      }
    }
    return { frame: 0, total: 1 };
  }

  _seekTo(target) {
    if (target === this.currentFrame && this.displayList.size > 0) return;
    if (target < this.currentFrame || this.displayList.size === 0) {
      this.displayList.clear();
      for (let f = 0; f <= target; f++) {
        this._applyFrame(f, f < target);
      }
    } else {
      for (let f = this.currentFrame + 1; f <= target; f++) {
        this._applyFrame(f, f < target);
      }
    }
  }

  _applyFrame(frameIdx, silent) {
    this.currentFrame = frameIdx;
    if (this.stopFrames && this.stopFrames.has(frameIdx)) {
      this.playing = false;
    }
    if (!this.def || frameIdx >= this.def.f.length) return;
    const ops = this.def.f[frameIdx];
    let dirty = false;

    for (let i = 0; i < ops.length; i++) {
      const op = ops[i];
      if (op.t === 'r') {
        if (this.displayList.delete(op.d)) dirty = true;
      } else if (op.t === 's') {
        if (!silent && this.lib.onTimelineSound) {
          this.lib.onTimelineSound(op.id);
        }
      } else if (op.t === 'p') {
        const existing = this.displayList.get(op.d);
        if (op.mv && existing && !op.id) {
          if (op.m) existing.mat = op.m;
          if (op.c) existing.cx = op.c;
          if (op.n) existing.name = op.n;
          if (op.cd !== undefined) existing.clipDepth = op.cd;
        } else {
          const cid = op.id !== undefined ? op.id : (existing ? existing.cid : null);
          const isSprite = cid != null && !!this.lib.getSpriteDef(cid);
          const mc = isSprite ? new MovieClip(this.lib, cid, this.frameOverrides) : null;
          if (mc && op.n) mc.name = op.n;
          this.displayList.set(op.d, {
            depth: op.d,
            cid,
            mc,
            mat: op.m || (existing ? existing.mat : IDENTITY_MAT),
            cx: op.c || null,
            name: op.n || (existing ? existing.name : null),
            clipDepth: op.cd || 0,
          });
          dirty = true;
        }
      }
    }

    if (dirty) {
      this.sortedDepths = Array.from(this.displayList.keys()).sort((a, b) => a - b);
    }
    if (!silent && this.onFrameReached) {
      this.onFrameReached(frameIdx);
    }
  }

  render(ctx, parentCx = null, isMask = false, cullRect = null) {
    if (!this.visible) return;
    const myCx = concatCx(parentCx, this.cx);

    ctx.save();
    if (this.x !== 0 || this.y !== 0) ctx.translate(this.x, this.y);
    if (this.rotation !== 0) ctx.rotate((this.rotation * Math.PI) / 180);
    if (this.scaleX !== 1 || this.scaleY !== 1) ctx.scale(this.scaleX, this.scaleY);

    let activeClipEnd = -1;

    for (let i = 0; i < this.sortedDepths.length; i++) {
      const depth = this.sortedDepths[i];
      if (activeClipEnd !== -1 && depth > activeClipEnd) {
        ctx.restore();
        activeClipEnd = -1;
      }

      const entry = this.displayList.get(depth);
      if (!entry || entry.cid == null) continue;
      if (HIDDEN_IDS.has(entry.cid)) continue;
      if (entry.name && HIDDEN_NAMES.has(entry.name)) continue;

      const ov = entry.name ? this.childOverrides.get(entry.name) : null;
      if (ov && ov.visible === false) continue;

      const m = entry.mat;
      if (cullRect && m) {
        // Coarse horizontal culling for massive level background layers
        const tx = m[4];
        if (tx < cullRect.minX - 1800 || tx > cullRect.maxX + 1800) continue;
      }

      const entryCx = concatCx(myCx, ov && ov.cx ? ov.cx : entry.cx);

      if (entry.clipDepth > 0) {
        ctx.save();
        ctx.save();
        ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
        if (entry.mc) {
          entry.mc.render(ctx, entryCx, true);
        } else {
          this.lib.drawShape(ctx, entry.cid, entryCx, true);
        }
        ctx.restore();
        activeClipEnd = entry.clipDepth;
        continue;
      }

      ctx.save();
      ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
      if (entry.mc) {
        entry.mc.render(ctx, entryCx, isMask);
      } else {
        this.lib.drawShape(ctx, entry.cid, entryCx, isMask);
      }
      ctx.restore();
    }

    if (activeClipEnd !== -1) {
      ctx.restore();
    }
    ctx.restore();
  }
}
