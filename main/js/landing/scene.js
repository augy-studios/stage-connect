// The homepage's 3D scene: one fixed canvas behind the page.
//
// Scene units are page pixels, as on the GFTV hello site: the camera's field
// of view and distance put anything at z = 0 at its page size, and the
// camera follows the scroll, so a point at page (x, y) is at scene
// (x - width / 2, -y, 0). That lets the stage sit exactly over its anchor
// (#home-stage) and the shapes behind drift by depth as the page scrolls.
//
// Parts:
//   stage    a platform, a screen showing a live poll, a presenter and two
//            rows of audience, some holding up phones
//   phone    a big audience phone floating in front, voting on its own
//   coins    reaction coins that fly from the audience's phones to the
//            screen, and a burst of them at the call to action
//   shapes   pastel shapes behind everything, drawn in a pass of their own

import {
  BoxGeometry, CanvasTexture, CapsuleGeometry, CircleGeometry, Color, CylinderGeometry, DirectionalLight,
  DoubleSide, ExtrudeGeometry, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  PerspectiveCamera, PlaneGeometry, RingGeometry, SRGBColorSpace, Scene, Shape, ShapeGeometry, SphereGeometry,
  WebGLRenderer,
} from '../vendor/three.module.min.js';
import { qrMatrix, REACTIONS } from './mock.js';

const FOV = 30;
const PASTELS = ['#ccffcc', '#ffcccc', '#ccccff', '#ffffcc', '#ccffff', '#ffccff'];
const TONES = ['#8fe3a2', '#ffadbd', '#b0b6ff', '#ffd77a', '#8ee0ee'];
const TONE_SIDES = ['#4fbf6a', '#e57a91', '#7a82e6', '#e0ae3c', '#4fb9cc'];
const SKIN = ['#f6d3b3', '#e0ac7e', '#c68642', '#8d5524', '#ffdbac', '#d9a066'];
const BEZEL = '#1b211e';
const FONT = 'Jua, "Segoe UI", "Noto Sans Tamil", "Noto Sans SC", sans-serif';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (x) => 1 - (1 - clamp(x, 0, 1)) ** 3;
const rand = (a, b) => a + Math.random() * (b - a);

// ---- drawing helpers ----

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Lines that fit maxWidth; text without spaces (Chinese) breaks anywhere.
function wrap(ctx, text, maxWidth, maxLines) {
  const parts = /\s/.test(text) ? text.split(/(\s+)/) : [...text];
  const lines = [];
  let line = '';
  for (const part of parts) {
    const next = line + part;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line.trim());
      line = part.trimStart();
    } else {
      line = next;
    }
  }
  if (line.trim()) lines.push(line.trim());
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/.$/, '')}…`;
  }
  return lines;
}

function fitText(ctx, text, x, y, maxWidth) {
  let s = text;
  while (s.length > 1 && ctx.measureText(s).width > maxWidth) s = s.slice(0, -1);
  ctx.fillText(s === text ? s : `${s.slice(0, -1)}…`, x, y);
}

function iconImage(name, colour) {
  const svg = icon(name).replace(/currentColor/g, colour).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" ');
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

function slab(w, h, depth, r) {
  const s = new Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  const g = new ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 2, bevelSize: 2, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -depth / 2);
  return g;
}

function canvasTexture(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return { canvas, ctx: canvas.getContext('2d'), texture };
}

// ---- theme ----

function readTheme() {
  const root = document.documentElement;
  const css = getComputedStyle(root);
  const dark = root.getAttribute('data-mode') === 'dark';
  return {
    dark,
    brand: css.getPropertyValue('--brand').trim() || '#ccffcc',
    brandInk: css.getPropertyValue('--brand-ink').trim() || '#1f6b3d',
    screen: dark ? '#141a17' : '#ffffff',
    line: dark ? 'rgba(255,255,255,0.09)' : 'rgba(18,24,21,0.07)',
    ink: dark ? '#eef2ef' : '#121815',
    muted: dark ? '#9aa7a0' : '#5b665f',
    live: dark ? '#ffcdc9' : '#ad1a1a',
  };
}

// ---- the poll on the big screen ----

class PollScreen {
  constructor(images) {
    this.images = images;
    this.paint = canvasTexture(1024, 585);
    this.qr = qrMatrix(25, 11);
    this.counts = [0, 0, 0, 0];
    this.shown = [0, 0, 0, 0];
    this.reactions = [12, 8, 6, 3, 5];
    this.weights = [0.36, 0.3, 0.21, 0.13];
    this.clock = 0;
    this.hold = 0;
    this.dirty = true;
  }

  get texture() { return this.paint.texture; }

  tick(dt) {
    this.clock += dt;
    if (this.clock < 0.22) return;
    this.clock = 0;
    const total = this.counts.reduce((a, b) => a + b, 0);
    if (total >= 150) {
      this.hold += 0.22;
      if (this.hold > 3) { this.counts = [0, 0, 0, 0]; this.hold = 0; }
    } else {
      let r = Math.random();
      let i = 0;
      while (i < 3 && (r -= this.weights[i]) > 0) i++;
      this.counts[i] += 1 + Math.floor(Math.random() * 2);
    }
    this.dirty = true;
  }

  react(i) { this.reactions[i]++; this.dirty = true; }

  draw(theme) {
    const { ctx, canvas, texture } = this.paint;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    roundRect(ctx, 0, 0, W, H, 26);
    ctx.clip();
    ctx.fillStyle = theme.screen;
    ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = 'middle';

    // Header: stage name and the LIVE badge.
    ctx.font = `28px ${FONT}`;
    ctx.fillStyle = theme.muted;
    ctx.textAlign = 'start';
    fitText(ctx, t('landing.demo-stage'), 44, 46, 600);
    const live = t('common.live');
    const lw = ctx.measureText(live).width + 58;
    ctx.fillStyle = theme.dark ? 'rgba(255,205,201,0.16)' : 'rgba(173,26,26,0.12)';
    roundRect(ctx, W - 44 - lw, 26, lw, 40, 20);
    ctx.fill();
    ctx.fillStyle = theme.live;
    ctx.beginPath();
    ctx.arc(W - 44 - lw + 22, 46, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText(live, W - 44 - lw + 38, 47);

    // Question.
    ctx.fillStyle = theme.ink;
    ctx.font = `44px ${FONT}`;
    const lines = wrap(ctx, t('home.demo.poll-q'), 640, 2);
    lines.forEach((l, i) => ctx.fillText(l, 44, 118 + i * 50));
    const top = 118 + lines.length * 50 + 14;

    // Bars, eased towards the counts.
    const total = this.counts.reduce((a, b) => a + b, 0);
    const rowH = Math.min(76, (H - 90 - top) / 4);
    for (let i = 0; i < 4; i++) {
      const target = total ? this.counts[i] / total : 0;
      this.shown[i] += (target - this.shown[i]) * 0.35;
      const y = top + i * rowH;
      ctx.font = `28px ${FONT}`;
      ctx.fillStyle = theme.ink;
      fitText(ctx, t(`home.demo.poll-${i + 1}`), 44, y + rowH / 2 - 4, 170);
      ctx.fillStyle = theme.line;
      roundRect(ctx, 230, y + rowH / 2 - 24, 420, 40, 12);
      ctx.fill();
      if (this.shown[i] > 0.005) {
        ctx.fillStyle = TONES[i];
        roundRect(ctx, 230, y + rowH / 2 - 24, Math.max(24, 420 * this.shown[i]), 40, 12);
        ctx.fill();
      }
      ctx.fillStyle = theme.ink;
      ctx.fillText(`${Math.round(this.shown[i] * 100)}%`, 668, y + rowH / 2 - 4);
    }

    // QR code and address.
    const qx = 772;
    const qy = 132;
    const qs = 208;
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, qx - 12, qy - 12, qs + 24, qs + 24, 18);
    ctx.fill();
    const cell = qs / this.qr.length;
    ctx.fillStyle = '#121815';
    this.qr.forEach((row, y) => row.forEach((on, x) => { if (on) ctx.fillRect(qx + x * cell, qy + y * cell, cell + 0.5, cell + 0.5); }));
    ctx.textAlign = 'center';
    ctx.font = `20px ${FONT}`;
    ctx.fillStyle = theme.muted;
    ctx.fillText('live.stage.uwuapps.org/', qx + qs / 2, qy + qs + 42);
    ctx.font = `26px ${FONT}`;
    ctx.fillStyle = theme.brandInk;
    ctx.fillText('lunch-poll', qx + qs / 2, qy + qs + 74);

    // Footer: reaction counts and votes.
    ctx.fillStyle = theme.line;
    ctx.fillRect(0, H - 72, W, 2);
    ctx.textAlign = 'start';
    ctx.font = `26px ${FONT}`;
    let x = 44;
    REACTIONS.forEach((r, i) => {
      const img = this.images[r];
      if (img) ctx.drawImage(img, x, H - 54, 36, 36);
      ctx.fillStyle = theme.ink;
      const n = formatNumber(this.reactions[i]);
      ctx.fillText(n, x + 44, H - 35);
      x += 52 + ctx.measureText(n).width + 26;
    });
    ctx.textAlign = 'end';
    ctx.fillStyle = theme.muted;
    ctx.fillText(t('home.demo.votes', { count: total }), W - 44, H - 35);
    ctx.restore();
    texture.needsUpdate = true;
    this.dirty = Math.abs(this.shown.reduce((a, b, i) => a + b - (total ? this.counts[i] / total : 0), 0)) > 0.01;
  }
}

// ---- the audience phone ----

class PhoneScreen {
  constructor(images) {
    this.images = images;
    this.paint = canvasTexture(360, 720);
    this.time = 0;
    this.picked = -1;
    this.hover = -1;
    this.sent = 0;
    this.dirty = true;
  }

  get texture() { return this.paint.texture; }

  tick(dt) {
    const before = `${this.hover}${this.picked}${this.sent > 0}`;
    this.time = (this.time + dt) % 7;
    this.hover = this.time > 1.2 && this.time < 2.2 ? 1 : -1;
    this.picked = this.time >= 2.2 ? 1 : -1;
    this.sent = this.time >= 2.2 && this.time < 4.4 ? 1 : 0;
    if (before !== `${this.hover}${this.picked}${this.sent > 0}`) this.dirty = true;
  }

  draw(theme) {
    const { ctx, canvas, texture } = this.paint;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    roundRect(ctx, 0, 0, W, H, 44);
    ctx.clip();
    ctx.fillStyle = theme.screen;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = BEZEL;
    roundRect(ctx, W / 2 - 60, 16, 120, 30, 15);
    ctx.fill();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'start';
    ctx.font = `20px ${FONT}`;
    ctx.fillStyle = theme.muted;
    fitText(ctx, t('landing.demo-stage'), 28, 82, W - 56);
    ctx.font = `30px ${FONT}`;
    ctx.fillStyle = theme.ink;
    const lines = wrap(ctx, t('home.demo.poll-q'), W - 56, 3);
    lines.forEach((l, i) => ctx.fillText(l, 28, 132 + i * 38));
    let y = 132 + lines.length * 38 + 20;
    for (let i = 0; i < 4; i++) {
      const on = this.picked === i;
      const hover = this.hover === i;
      ctx.fillStyle = on ? theme.brand : theme.line;
      roundRect(ctx, 24, y, W - 48, 70, 18);
      ctx.fill();
      if (on || hover) {
        ctx.strokeStyle = theme.brandInk;
        ctx.lineWidth = 3;
        roundRect(ctx, 24, y, W - 48, 70, 18);
        ctx.stroke();
      }
      ctx.fillStyle = on ? '#121815' : theme.ink;
      ctx.font = `26px ${FONT}`;
      fitText(ctx, t(`home.demo.poll-${i + 1}`), 46, y + 36, W - 92);
      y += 84;
    }
    // Reaction buttons along the bottom.
    const size = 52;
    const gap = (W - 48 - size * 5) / 4;
    REACTIONS.forEach((r, i) => {
      const x = 24 + i * (size + gap);
      ctx.fillStyle = theme.line;
      roundRect(ctx, x, H - 96, size, size, 16);
      ctx.fill();
      const img = this.images[`${r}-tone`];
      if (img) ctx.drawImage(img, x + 10, H - 86, size - 20, size - 20);
    });
    if (this.sent) {
      ctx.font = `24px ${FONT}`;
      const text = t('home.demo.sent');
      const w = ctx.measureText(text).width + 44;
      ctx.fillStyle = theme.ink;
      roundRect(ctx, W / 2 - w / 2, H - 170, w, 46, 23);
      ctx.fill();
      ctx.fillStyle = theme.screen;
      ctx.textAlign = 'center';
      ctx.fillText(text, W / 2, H - 146);
    }
    ctx.restore();
    texture.needsUpdate = true;
    this.dirty = false;
  }
}

// ---- reaction coins ----

class Coins {
  constructor(parent, faces, size, max) {
    this.parent = parent;
    this.items = [];
    const geometry = new CylinderGeometry(size, size, size * 0.3, 32);
    geometry.rotateX(Math.PI / 2);
    for (let i = 0; i < max; i++) {
      const side = new MeshLambertMaterial({ color: TONE_SIDES[0], transparent: true });
      const face = new MeshBasicMaterial({ map: faces[0], transparent: true });
      const mesh = new Mesh(geometry, [side, face, face]);
      mesh.visible = false;
      parent.add(mesh);
      this.items.push({ mesh, side, face, life: 0, max: 1, vel: { x: 0, y: 0, z: 0 }, spin: 0, gravity: 0 });
    }
    this.faces = faces;
  }

  spawn(type, x, y, z, vel, life, gravity = 0, scale = 1) {
    const it = this.items.find((c) => !c.mesh.visible);
    if (!it) return;
    it.mesh.visible = true;
    it.mesh.position.set(x, y, z);
    it.mesh.rotation.set(rand(-0.3, 0.3), rand(0, Math.PI), rand(-0.4, 0.4));
    it.side.color.set(TONE_SIDES[type]);
    it.face.map = this.faces[type];
    it.face.needsUpdate = true;
    it.vel = vel;
    it.life = 0;
    it.max = life;
    it.spin = rand(2, 4) * (Math.random() < 0.5 ? -1 : 1);
    it.gravity = gravity;
    it.scale = scale;
  }

  update(dt) {
    for (const it of this.items) {
      if (!it.mesh.visible) continue;
      it.life += dt;
      if (it.life >= it.max) { it.mesh.visible = false; continue; }
      it.vel.y -= it.gravity * dt;
      if (!it.gravity) { it.vel.x *= 0.99; it.vel.y *= 0.993; }
      it.mesh.position.x += it.vel.x * dt;
      it.mesh.position.y += it.vel.y * dt;
      it.mesh.position.z += it.vel.z * dt;
      it.mesh.rotation.y += it.spin * dt;
      const grow = ease(it.life / 0.3);
      const fade = clamp((it.max - it.life) / 0.6, 0, 1);
      it.mesh.scale.setScalar(Math.max(0.001, grow * it.scale));
      it.side.opacity = fade;
      it.face.opacity = fade;
    }
  }
}

// ---- the stage ----

function figure(body, skin, scale = 1) {
  const g = new Group();
  const torso = new Mesh(new CapsuleGeometry(30 * scale, 46 * scale, 4, 12), new MeshLambertMaterial({ color: body }));
  const head = new Mesh(new SphereGeometry(24 * scale, 20, 14), new MeshLambertMaterial({ color: skin }));
  torso.position.y = -(24 + 30 + 23) * scale;
  g.add(torso, head);
  g.userData = { head, torso };
  return g;
}

class Stage {
  constructor(scene, faces, pollTex, phoneTex, theme) {
    this.group = new Group();
    scene.add(this.group);
    this.inner = new Group();
    this.group.add(this.inner);

    // Platform.
    this.platformMat = new MeshLambertMaterial({ color: theme.brand });
    this.platform = new Mesh(slab(920, 230, 26, 40), this.platformMat);
    this.platform.rotation.x = -Math.PI / 2;
    this.platform.position.set(0, -95, -40);
    this.inner.add(this.platform);
    this.edge = new Mesh(new BoxGeometry(900, 10, 6), new MeshLambertMaterial({ color: BEZEL }));
    this.edge.position.set(0, -105, 76);
    this.inner.add(this.edge);

    // Screen on a post.
    this.screen = new Group();
    const body = new Mesh(slab(570, 330, 18, 22), new MeshLambertMaterial({ color: BEZEL }));
    const face = new Mesh(new PlaneGeometry(552, 315), new MeshBasicMaterial({ map: pollTex, transparent: true, toneMapped: false }));
    face.position.z = 12;
    const post = new Mesh(new BoxGeometry(16, 60, 16), new MeshLambertMaterial({ color: BEZEL }));
    post.position.set(0, -190, -6);
    this.screen.add(body, face, post);
    this.screen.position.set(30, 105, -110);
    this.inner.add(this.screen);

    // Presenter.
    this.presenter = figure(theme.brandInk, SKIN[1], 1.05);
    this.presenter.position.set(-370, 75, -60);
    this.presenter.rotation.y = 0.5;
    this.inner.add(this.presenter);

    // Audience: two rows seen from behind, some holding up phones.
    this.people = [];
    this.phones = [];
    const rows = [{ z: 120, y: -150, n: 7, gap: 112, s: 0.85 }, { z: 240, y: -200, n: 6, gap: 140, s: 1 }];
    rows.forEach((row, r) => {
      for (let i = 0; i < row.n; i++) {
        const p = figure(PASTELS[(i + r * 3) % PASTELS.length], SKIN[(i * 2 + r) % SKIN.length], row.s);
        const x = (i - (row.n - 1) / 2) * row.gap + (r ? 0 : 20);
        p.position.set(x, row.y, row.z);
        p.userData.base = row.y;
        p.userData.phase = Math.random() * Math.PI * 2;
        p.userData.delay = 0.15 + (r * row.n + i) * 0.05;
        this.inner.add(p);
        this.people.push(p);
        if ((i + r) % 2 === 0) {
          const phone = new Group();
          const shell = new Mesh(new BoxGeometry(22 * row.s, 40 * row.s, 4), new MeshLambertMaterial({ color: BEZEL }));
          const glow = new Mesh(new PlaneGeometry(18 * row.s, 34 * row.s), new MeshBasicMaterial({ color: TONES[(i + r) % 5], toneMapped: false }));
          glow.position.z = -2.2;
          glow.rotation.y = Math.PI;
          phone.add(shell, glow);
          phone.position.set(18 * row.s, 34 * row.s, -10);
          phone.rotation.x = 0.2;
          p.add(phone);
          this.phones.push({ phone, person: p });
        }
      }
    });

    // The big phone in front.
    this.phone = new Group();
    const shell = new Mesh(slab(156, 310, 14, 26), new MeshLambertMaterial({ color: BEZEL }));
    const screen = new Mesh(new PlaneGeometry(144, 290), new MeshBasicMaterial({ map: phoneTex, transparent: true, toneMapped: false }));
    screen.position.z = 10;
    this.phone.add(shell, screen);
    this.phone.position.set(395, 50, 180);
    this.inner.add(this.phone);

    this.coins = new Coins(this.inner, faces, 24, 40);
    this.spawnClock = 0;
    this.start = performance.now();
  }

  setTheme(theme) {
    this.platformMat.color.set(new Color(theme.brand).lerp(new Color(theme.dark ? '#2a332e' : '#ffffff'), theme.dark ? 0.55 : 0.15));
    this.presenter.userData.torso.material.color.set(theme.brandInk);
  }

  update(view, rect, dt, now, pointer, onReact) {
    const s = rect.width / 1000;
    const visible = rect.bottom > -300 && rect.top < view.height + 300;
    this.group.visible = visible;
    if (!visible) return false;
    this.group.position.set(rect.left + rect.width / 2 + view.scrollX - view.width / 2, -(rect.top + rect.height / 2 + view.scrollY), 0);
    this.group.scale.setScalar(s);

    const p = clamp((view.height * 0.5 - (rect.top + rect.height * 0.5)) / view.height, -1, 1);
    this.inner.rotation.x = 0.05 + p * 0.22 + pointer.y * 0.05;
    this.inner.rotation.y = pointer.x * 0.12;

    // Everything rises into place when the scene first appears.
    const age = (now - this.start) / 1000;
    this.screen.scale.setScalar(0.6 + 0.4 * ease(age / 0.9));
    this.screen.position.y = 105 - 40 * (1 - ease(age / 0.9));
    this.people.forEach((person) => {
      const k = ease((age - person.userData.delay) / 0.6);
      person.position.y = person.userData.base - (1 - k) * 120 + Math.sin(now / 600 + person.userData.phase) * 3;
      person.scale.setScalar(Math.max(0.001, k));
    });
    this.presenter.rotation.y = 0.5 + Math.sin(now / 1400) * 0.25;
    this.phone.position.y = 50 + Math.sin(now / 900) * 8 + p * 70;
    this.phone.rotation.set(0.06 - p * 0.15, -0.38 + p * 0.5 + pointer.x * 0.15, 0.04);
    this.phone.scale.setScalar(ease((age - 0.5) / 0.7) || 0.001);

    // Coins from a held-up phone towards the screen.
    this.spawnClock += dt;
    if (age > 1 && this.spawnClock > 0.32) {
      this.spawnClock = 0;
      const from = this.phones[Math.floor(Math.random() * this.phones.length)];
      const pos = from.phone.getWorldPosition(from.phone.position.clone().set(0, 0, 0));
      this.inner.worldToLocal(pos);
      const type = [0, 0, 1, 1, 2, 3, 4, 0][Math.floor(Math.random() * 8)];
      this.coins.spawn(type, pos.x, pos.y + 20, pos.z, { x: (30 - pos.x) * 0.25 + rand(-30, 30), y: rand(190, 260), z: rand(-120, -70) }, 2.4);
      onReact(type);
      from.person.userData.phase += 1.2;
    }
    this.coins.update(dt);
    return true;
  }
}

// ---- the shapes behind ----

function shapeGeometry(kind) {
  if (kind === 'circle') return new CircleGeometry(0.5, 40);
  if (kind === 'ring') return new RingGeometry(0.3, 0.5, 40);
  const s = new Shape();
  if (kind === 'square') {
    const r = 0.12;
    s.moveTo(-0.5 + r, -0.5);
    s.lineTo(0.5 - r, -0.5); s.quadraticCurveTo(0.5, -0.5, 0.5, -0.5 + r);
    s.lineTo(0.5, 0.5 - r); s.quadraticCurveTo(0.5, 0.5, 0.5 - r, 0.5);
    s.lineTo(-0.5 + r, 0.5); s.quadraticCurveTo(-0.5, 0.5, -0.5, 0.5 - r);
    s.lineTo(-0.5, -0.5 + r); s.quadraticCurveTo(-0.5, -0.5, -0.5 + r, -0.5);
  } else if (kind === 'triangle') {
    s.moveTo(0, 0.5); s.lineTo(0.5, -0.4); s.lineTo(-0.5, -0.4); s.lineTo(0, 0.5);
  } else {
    s.moveTo(-0.5, -0.5); s.lineTo(0.5, -0.5); s.absarc(-0.5, -0.5, 1, 0, Math.PI / 2, false); s.lineTo(-0.5, -0.5);
  }
  return new ShapeGeometry(s, 16);
}

class Shapes {
  constructor(scene, narrow) {
    this.items = [];
    const kinds = ['circle', 'square', 'triangle', 'fan', 'ring'];
    const geoms = Object.fromEntries(kinds.map((k) => [k, shapeGeometry(k)]));
    const n = narrow ? 14 : 24;
    for (let i = 0; i < n; i++) {
      const mat = new MeshBasicMaterial({ color: PASTELS[i % PASTELS.length], transparent: true, opacity: 0.55, side: DoubleSide, depthWrite: false });
      const mesh = new Mesh(geoms[kinds[i % kinds.length]], mat);
      scene.add(mesh);
      this.items.push({
        mesh, mat,
        u: (i + Math.random() * 0.8) / n,
        side: Math.random() < 0.5 ? -1 : 1,
        edge: rand(0.28, 0.58),
        z: rand(-900, -150),
        size: rand(70, 190),
        spin: rand(-0.15, 0.15),
        tilt: rand(0.2, 0.6),
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  setTheme(theme) { this.items.forEach((it) => { it.mat.opacity = theme.dark ? 0.2 : 0.55; }); }

  layout(view, docHeight) {
    this.items.forEach((it) => {
      const depth = (view.distance - it.z) / view.distance;
      it.mesh.position.set(it.side * view.width * it.edge * depth, -(it.u * docHeight), it.z);
      it.mesh.scale.setScalar(it.size * Math.min(1, view.width / 900 + 0.3));
    });
  }

  update(t) {
    this.items.forEach((it) => {
      it.mesh.rotation.z = it.phase + t * it.spin;
      it.mesh.rotation.x = Math.sin(t * 0.3 + it.phase) * it.tilt;
      it.mesh.rotation.y = Math.cos(t * 0.25 + it.phase) * it.tilt;
    });
  }
}

// ---- start ----

export async function startScene({ canvas, stage, root, burst, onFail }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;

  await Promise.race([document.fonts?.load(`40px ${FONT}`), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});

  // Icons for the screens and coin faces.
  const images = {};
  await Promise.all(REACTIONS.flatMap((r, i) => [
    iconImage(r, '#121815').then((img) => { images[r] = img; }),
    iconImage(r, ['#1d7a3a', '#c02a55', '#464ccc', '#996000', '#0b7686'][i]).then((img) => { images[`${r}-tone`] = img; }),
  ]));
  const faces = REACTIONS.map((r, i) => {
    const paint = canvasTexture(128, 128);
    const { ctx } = paint;
    ctx.fillStyle = TONES[i];
    ctx.beginPath();
    ctx.arc(64, 64, 64, 0, Math.PI * 2);
    ctx.fill();
    if (images[r]) ctx.drawImage(images[r], 24, 24, 80, 80);
    paint.texture.needsUpdate = true;
    return paint.texture;
  });

  let theme = readTheme();
  const scene = new Scene();
  const backdrop = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 1, 10000);
  scene.add(new HemisphereLight(0xffffff, 0x8a8f8c, 1.9));
  const sun = new DirectionalLight(0xffffff, 1.8);
  sun.position.set(-0.5, 1, 0.9);
  scene.add(sun);

  const poll = new PollScreen(images);
  const phone = new PhoneScreen(images);
  const hero = new Stage(scene, faces, poll.texture, phone.texture, theme);
  const shapes = new Shapes(backdrop, window.innerWidth < 700);
  const burstGroup = new Group();
  scene.add(burstGroup);
  const burstCoins = new Coins(burstGroup, faces, 30, 24);
  let burstArmed = true;

  const view = { width: 1, height: 1, scrollX: 0, scrollY: 0, distance: 1 };
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

  function layout() {
    view.width = window.innerWidth;
    view.height = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, view.width < 700 ? 1.5 : 1.75));
    renderer.setSize(view.width, view.height, false);
    view.distance = (view.height / 2) / Math.tan((FOV * Math.PI) / 360);
    camera.aspect = view.width / view.height;
    camera.near = view.distance * 0.05;
    camera.far = view.distance * 6;
    camera.updateProjectionMatrix();
    shapes.layout(view, root.scrollHeight);
  }

  function applyTheme() {
    theme = readTheme();
    hero.setTheme(theme);
    shapes.setTheme(theme);
    poll.draw(theme);
    phone.draw(theme);
  }

  let running = true;
  let last = performance.now();
  let raf = 0;

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    view.scrollX = window.scrollX;
    view.scrollY = window.scrollY;
    camera.position.set(0, -(view.scrollY + view.height / 2), view.distance);
    pointer.x += (pointer.tx - pointer.x) * 0.06;
    pointer.y += (pointer.ty - pointer.y) * 0.06;

    const rect = stage.getBoundingClientRect();
    const heroOn = hero.update(view, rect, dt, now, pointer, (type) => poll.react(type));
    if (heroOn) {
      poll.tick(dt);
      phone.tick(dt);
      if (poll.dirty) poll.draw(theme);
      if (phone.dirty) phone.draw(theme);
    }

    // A burst of coins as the call to action comes into view.
    if (burst) {
      const b = burst.getBoundingClientRect();
      if (burstArmed && b.top < view.height * 0.7 && b.bottom > 0) {
        burstArmed = false;
        for (let i = 0; i < 18; i++) {
          const x = b.left + view.scrollX + rand(0.1, 0.9) * b.width - view.width / 2;
          burstCoins.spawn(i % 5, x, -(b.bottom + view.scrollY), rand(40, 160), { x: rand(-80, 80), y: rand(420, 640), z: rand(-40, 40) }, rand(1.8, 2.4), 520, 1.2);
        }
      } else if (b.top > view.height || b.bottom < 0) {
        burstArmed = true;
      }
    }
    burstCoins.update(dt);
    shapes.update(now / 1000);

    renderer.clear();
    renderer.render(backdrop, camera);
    renderer.clearDepth();
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }

  let pending = 0;
  const relayout = () => { clearTimeout(pending); pending = setTimeout(layout, 120); };
  window.addEventListener('resize', relayout);
  new ResizeObserver(relayout).observe(root);
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    pointer.tx = (e.clientX / view.width) * 2 - 1;
    pointer.ty = (e.clientY / view.height) * 2 - 1;
  }, { passive: true });
  new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode', 'data-color-theme'] });
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    running = false;
    cancelAnimationFrame(raf);
    if (onFail) onFail();
  });

  layout();
  applyTheme();
  // Draw one frame before the stand-in is swapped out, so nothing blinks.
  await new Promise((resolve) => {
    raf = requestAnimationFrame((now) => { frame(now); resolve(); });
  });

  return {
    pause() { running = false; cancelAnimationFrame(raf); },
    resume() {
      if (running) return;
      running = true;
      last = performance.now();
      layout();
      raf = requestAnimationFrame(frame);
    },
    relabel() { poll.draw(theme); phone.draw(theme); },
  };
}
