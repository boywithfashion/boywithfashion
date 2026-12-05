/* Rudy & Mia — Episode 1: "The Last Cookie" (wordless, action only).
 * RM.render(ctx, t) draws the frame at time t (seconds). Pure function of t.
 */
(function () {
  const RM = window.RM;
  const { clamp, lerp, seg, ease, easeOut, back, elastic, drawChar, ARMS, INK } = RM;
  const TAU = Math.PI * 2;
  const P = (y) => (1.2 * (y - 820)) / 430; // perspective scale at floor y
  const sR = (y) => 0.85 * P(y), sM = (y) => 0.85 * P(y), sMom = (y) => P(y);
  RM.DURATION = 46.1;

  // stack geometry (in front of the fridge)
  const STACK = { x: 790, y: 1330, s: 1.3 };
  const SEAT = STACK.y - 142 * STACK.s, CRATE_TOP = SEAT - 96 * STACK.s, BOOK_TOP = CRATE_TOP - 40 * STACK.s;
  const JAR = { x: 945, y: 760, s: 1.3 };
  const TOP = { x: 770, y: BOOK_TOP + 2, s: 1.14 }; // Rudy standing on top of the stack

  // ---------- camera ----------
  function camFix(c) {
    const z = Math.max(1, c.z);
    const hw = 540 / z, hh = 960 / z;
    return { x: clamp(c.x, hw, RM.WORLD_W - hw), y: clamp(c.y, hh, RM.WORLD_H - hh), z };
  }
  const camLerp = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k) });
  function shakeAt(t, amp) {
    return [Math.sin(t * 91) * amp + Math.sin(t * 53) * amp * 0.5, Math.cos(t * 77) * amp + Math.sin(t * 41) * amp * 0.5];
  }

  // ---------- clock time (hours, for the wall clock) ----------
  function clockHours(t) {
    if (t < 16.6) return 16 + t * 0.01;
    if (t < 18.4) return 16.2 + ease(seg(t, 16.6, 18.4)) * (26 - 16.2);
    return 26 + (t - 18.4) * 0.004;
  }

  /** Draw the kitchen with camera; body(ctx) draws world-space content. Returns camera. */
  function kitchen(ctx, t, o) {
    const c = camFix(o.cam);
    const [sx, sy] = o.shake ? shakeAt(t, o.shake) : [0, 0];
    let wx = 0;
    if (o.whip != null) wx = (1 - easeOut(clamp(o.whip))) * 700;
    ctx.save();
    ctx.setTransform(c.z, 0, 0, c.z, 540 - c.x * c.z + sx + wx, 960 - c.y * c.z + sy);
    ctx.drawImage(RM.kitchen(o.mode), 0, 0);
    if (o.mode2 && o.mix > 0) {
      ctx.globalAlpha = o.mix; ctx.drawImage(RM.kitchen(o.mode2), 0, 0); ctx.globalAlpha = 1;
    }
    const h = clockHours(t);
    RM.clockFace(ctx, RM.CLOCK[0], RM.CLOCK[1], RM.CLOCK[2], ((h % 12) / 12) * TAU, (h % 1) * TAU);
    if (o.jar !== false) RM.jar(ctx, JAR.x, JAR.y, JAR.s, o.jar || { cookies: 8 });
    if (o.body) o.body(ctx);
    ctx.restore();
    c.sx = sx + wx; c.sy = sy;
    return c;
  }
  const w2s = (c, x, y) => [540 + (x - c.x) * c.z + (c.sx || 0), 960 + (y - c.y) * c.z + (c.sy || 0)];

  // ---------- darkness overlay with light holes (screen space) ----------
  let dk;
  function darkness(ctx, alpha, lights) {
    if (!dk) { dk = document.createElement('canvas'); dk.width = 1080; dk.height = 1920; }
    const d = dk.getContext('2d');
    d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, 1080, 1920);
    d.fillStyle = `rgba(6,10,34,${alpha})`;
    d.fillRect(0, 0, 1080, 1920);
    d.globalCompositeOperation = 'destination-out';
    for (const L of lights) {
      if (L.cone) {
        const [x, y] = L.from, a = L.dir, len = L.len, sp = L.spread;
        const g = d.createRadialGradient(x, y, 10, x, y, len);
        g.addColorStop(0, `rgba(0,0,0,${L.k || 0.95})`); g.addColorStop(0.7, `rgba(0,0,0,${(L.k || 0.95) * 0.8})`); g.addColorStop(1, 'rgba(0,0,0,0)');
        d.fillStyle = g;
        d.beginPath(); d.moveTo(x, y);
        d.arc(x, y, len, a - sp, a + sp); d.closePath(); d.fill();
      } else {
        const g = d.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r);
        g.addColorStop(0, `rgba(0,0,0,${L.k || 0.9})`); g.addColorStop(1, 'rgba(0,0,0,0)');
        d.fillStyle = g; d.fillRect(L.x - L.r, L.y - L.r, L.r * 2, L.r * 2);
      }
    }
    ctx.drawImage(dk, 0, 0);
    // warm tint inside flashlight cones
    for (const L of lights) if (L.cone) {
      const [x, y] = L.from;
      const g = ctx.createRadialGradient(x, y, 10, x, y, L.len);
      g.addColorStop(0, 'rgba(255,230,140,0.28)'); g.addColorStop(1, 'rgba(255,230,140,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, L.len, L.dir - L.spread, L.dir + L.spread); ctx.closePath(); ctx.fill();
    }
  }
  function windowGlow(c) {
    // moonlight from the window
    const [x, y] = w2s(c, 450, 560);
    return { x, y, r: 380 * c.z, k: 0.55 };
  }
  function atticLight(ctx, c, t, t0, t1) {
    if (t < t0 || t > t1) return;
    const k = Math.min(seg(t, t0, t0 + 0.08), 1 - seg(t, t1 - 0.08, t1));
    const flick = 0.75 + 0.25 * Math.sin(t * 50) * Math.sin(t * 13);
    const [ax, ay, aw, ah] = RM.ATTIC;
    const [x, y] = w2s(c, ax, ay);
    const z = c.z;
    ctx.save(); ctx.globalAlpha = k * flick;
    const g = ctx.createRadialGradient(x + aw * z / 2, y + ah * z / 2, 0, x + aw * z / 2, y + ah * z / 2, 70 * z);
    g.addColorStop(0, 'rgba(255,220,120,0.8)'); g.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 60 * z, y - 60 * z, aw * z + 120 * z, ah * z + 120 * z);
    ctx.fillStyle = '#ffd36b'; ctx.fillRect(x, y, aw * z, ah * z);
    // a silhouette in the window: someone with a tall hat... who?
    ctx.fillStyle = '#1a1020';
    ctx.beginPath(); ctx.arc(x + aw * z * 0.5, y + ah * z * 0.62, 9 * z, 0, TAU); ctx.fill();
    ctx.fillRect(x + aw * z * 0.5 - 12 * z, y + ah * z * 0.78, 24 * z, 14 * z);
    ctx.fillRect(x + aw * z * 0.5 - 8 * z, y + ah * z * 0.3, 16 * z, 8 * z);
    ctx.lineWidth = 3 * z; ctx.strokeStyle = INK; ctx.strokeRect(x, y, aw * z, ah * z);
    ctx.restore();
  }

  // ---------- reusable character states ----------
  const seatedMia = (t, o = {}) => Object.assign({ kind: 'mia', x: 150, y: 1540, s: sM(1540), noLegs: true, noShadow: true, blink: RM.blinkAt(t, 2), bob: Math.sin(t * 2.4) * 2 }, o);
  const seatedRudy = (t, o = {}) => Object.assign({ kind: 'rudy', x: 445, y: 1540, s: sR(1540), noLegs: true, noShadow: true, blink: RM.blinkAt(t, 1), bob: Math.sin(t * 2.1 + 1) * 2 }, o);

  function stack(ctx, o = {}) {
    const rot = o.rot || 0;
    ctx.save(); ctx.translate(STACK.x, STACK.y); ctx.rotate(rot); ctx.translate(-STACK.x, -STACK.y);
    if (o.chair !== false) RM.chair(ctx, o.chairX != null ? o.chairX : STACK.x, STACK.y, STACK.s);
    if (o.crate) {
      const k = o.crate; // 0..1 drop-in
      const y = lerp(SEAT - 500, SEAT, RM.easeIn(clamp(k)));
      ctx.save(); ctx.translate(STACK.x, y);
      const sq = k >= 1 ? Math.sin(clamp(o.crateT || 0) * 20) * Math.exp(-(o.crateT || 0) * 8) * 0.18 : 0;
      ctx.scale(1 + sq, 1 - sq); RM.crate(ctx, 0, 0, STACK.s); ctx.restore();
    }
    if (o.book) {
      const k = o.book;
      const y = lerp(CRATE_TOP - 500, CRATE_TOP, RM.easeIn(clamp(k)));
      RM.book(ctx, STACK.x + 4, y, STACK.s);
    }
    if (o.rudy) drawChar(ctx, o.rudy, o.t);
    ctx.restore();
  }

  // the "caught" moment, used for the hook (frame 0) and at 29s
  function caughtFrame(ctx, t, lt, o = {}) {
    const k = clamp(lt / 0.25);
    const camA = { x: 830, y: 760, z: 1.62 }, camB = { x: 830, y: 770, z: 1.78 };
    const shake = lt < 0.7 ? 14 * (1 - lt / 0.7) : 1.5;
    const rudy = {
      kind: 'rudy', x: TOP.x, y: TOP.y, s: TOP.s, expr: 'shock', look: [-0.9, 0.1],
      armR: [2.2, 1.9], armL: [-1.6, -2.6], sq: lt < 0.25 ? -0.08 * Math.sin(k * Math.PI) : 0,
      holdL: (c2) => RM.flashlight(c2), legL: [0.1, 0.05], legR: [-0.05, -0.02], blink: 0,
    };
    const c = kitchen(ctx, t, {
      mode: 'nightlit', cam: camLerp(camA, camB, easeOut(clamp(lt / 2))), shake,
      jar: { cookies: 0, lid: 1 }, body: (g) => {
        stack(g, { crate: 1, book: 1, rot: Math.sin(t * 9) * 0.01, rudy, t });
        RM.jar(g, JAR.x, JAR.y, JAR.s, { cookies: 0, lid: 1 }); // glass in front of hand
        // note pinched in the hand
        g.save(); g.translate(925, 640); g.rotate(-0.3); g.scale(0.3, 0.3); RM.note(g, 0, 0, 1, 0); g.restore();
      },
    });
    // comic burst
    const bk = back(clamp((lt - 0.02) / 0.3));
    RM.burst(ctx, 260, 420, 180 * bk, -0.15 + Math.sin(t * 8) * 0.04, '!?');
    RM.speedLines(ctx, 540, 900, 0.5 * (1 - clamp(lt / 1.2)) + 0.15, 4, 'rgba(255,255,255,0.7)');
    return c;
  }

  // ---------- shots ----------
  const shots = [];
  const shot = (t0, t1, fn) => shots.push({ t0, t1, fn });

  // S0 HOOK — Rudy caught on a tower of furniture, hand in the empty jar
  shot(0, 2.5, (ctx, lt, t) => { caughtFrame(ctx, t, lt + 0.35); });

  // S0b REWIND — tape rewinds to the afternoon
  shot(2.5, 3.3, (ctx, lt, t) => {
    caughtFrame(ctx, t, 2.2 - lt * 2.5);
    const k = lt / 0.8;
    ctx.save();
    ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = 'rgba(128,128,128,1)'; ctx.globalAlpha = 0.8; ctx.fillRect(0, 0, 1080, 1920);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(40,20,90,0.45)'; ctx.fillRect(0, 0, 1080, 1920);
    const r = RM.rng(Math.floor(t * 30));
    for (let i = 0; i < 10; i++) { ctx.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.25})`; ctx.fillRect(0, r() * 1920, 1080, 3 + r() * 14); }
    RM.clockFace(ctx, 540, 860, 210, -k * TAU * 3, -k * TAU * 18);
    // rewind icon
    ctx.translate(540, 1200);
    for (let i = 0; i < 2; i++) {
      RM.poly(ctx, [[-10 + i * 90 - 60, 0], [60 + i * 90 - 60, -60], [60 + i * 90 - 60, 60]].map(([x, y]) => [x - 40, y]));
      RM.blob(ctx, '#fff', 10);
    }
    ctx.restore();
  });

  // S1 DAY — Mom carries the full cookie jar and puts it on top of the fridge
  shot(3.3, 6.0, (ctx, lt, t) => {
    const walkK = seg(t, 3.3, 4.6);
    const momX = lerp(600, 830, walkK);
    const w = RM.walk(walkK * 7, walkK < 1 ? 0.4 : 0);
    const lift = ease(seg(t, 4.75, 5.3));
    const placed = t >= 5.35;
    const mom = Object.assign({}, walkK < 1 ? w : {}, {
      kind: 'mom', x: momX, y: 1330, s: sMom(1330), expr: placed ? 'normal' : 'happy', blink: RM.blinkAt(t, 3),
      armL: walkK < 1 ? w.armL : ARMS.down.L,
      armR: [lerp(0.9, 2.45, lift), lerp(1.9, 2.75, lift)],
      holdR: placed ? null : (g) => RM.jar(g, 0, 58, JAR.s / sMom(1330), { cookies: 8 }),
      look: [lift ? 0.6 : 0.8, -0.5 * lift],
    });
    if (placed) mom.armR = [lerp(2.45, 0.16, ease(seg(t, 5.35, 5.8))), lerp(2.75, 0.06, ease(seg(t, 5.35, 5.8)))];
    const c = kitchen(ctx, t, {
      mode: 'day', cam: camLerp({ x: 650, y: 980, z: 1.0 }, { x: 640, y: 1000, z: 1.06 }, ease(lt / 2.7)),
      jar: placed ? { cookies: 8 } : false,
      body: (g) => {
        drawChar(g, mom, t);
        const lookJar = [clamp((momX - 445) / 300, -1, 1), -0.3 - lift * 0.4];
        drawChar(g, seatedRudy(t, { expr: placed ? 'grin' : 'happy', look: lookJar, headTilt: 0.05 }), t);
        drawChar(g, seatedMia(t, { expr: 'normal', look: [clamp((momX - 150) / 300, -1, 1), -0.3], armR: [0.7, 2.6], holdR: (g2) => RM.juice(g2) }), t);
        RM.table(g);
        if (placed && t < 5.7) { // sparkle pop on placement
          const k = seg(t, 5.35, 5.7);
          for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; RM.star(g, JAR.x + Math.cos(a) * 110 * k, 680 + Math.sin(a) * 80 * k, 18 * (1 - k), '#ffe14d'); }
        }
      },
    });
  });

  // S2 — Mom's stern finger wag at the kids
  shot(6.0, 8.2, (ctx, lt, t) => {
    const wag = Math.sin(t * 15) * 0.32;
    const mom = {
      kind: 'mom', x: 860, y: 1330, s: sMom(1330), face: -1, expr: lt < 0.35 ? 'normal' : 'stern', blink: RM.blinkAt(t, 3),
      armR: [1.0, 2.75 + wag], armL: ARMS.hips.L, headTilt: Math.sin(t * 7.5) * 0.04, look: [0.3, 0.3],
      sq: lt < 0.25 ? Math.sin(lt / 0.25 * Math.PI) * 0.05 : 0,
    };
    kitchen(ctx, t, {
      mode: 'day', cam: camLerp({ x: 860, y: 930, z: 1.55 }, { x: 860, y: 920, z: 1.7 }, easeOut(lt / 2.2)),
      body: (g) => drawChar(g, mom, t),
    });
  });

  // S3 — Rudy fakes an innocent grin... then his eyes slide to the jar
  shot(8.2, 10.0, (ctx, lt, t) => {
    const slide = ease(seg(t, 9.05, 9.35));
    const r = seatedRudy(t, {
      expr: t < 9.35 ? 'grin' : 'sneaky', look: [lerp(-0.2, 1, slide), lerp(0, -0.8, slide)],
      headTilt: t < 9.0 ? Math.sin(lt * 14) * 0.06 : 0.08 * slide, blink: t < 9.0 ? RM.blinkAt(t, 1) : 0,
    });
    kitchen(ctx, t, {
      mode: 'day', cam: camLerp({ x: 430, y: 1010, z: 2.2 }, { x: 440, y: 1000, z: 2.45 }, ease(lt / 1.8)),
      body: (g) => { drawChar(g, seatedMia(t, { expr: 'normal', armR: [0.7, 2.6], holdR: (g2) => RM.juice(g2) }), t); drawChar(g, r, t); RM.table(g); },
    });
  });

  // S4 — the jar of cookies, glowing like treasure
  shot(10.0, 11.8, (ctx, lt, t) => {
    const c = kitchen(ctx, t, {
      mode: 'day', cam: camLerp({ x: JAR.x, y: 690, z: 2.6 }, { x: JAR.x, y: 690, z: 3.4 }, ease(lt / 1.8)),
      body: (g) => {
        const glow = g.createRadialGradient(JAR.x, 690, 10, JAR.x, 690, 220);
        glow.addColorStop(0, 'rgba(255,240,150,0.6)'); glow.addColorStop(1, 'rgba(255,240,150,0)');
        g.fillStyle = glow; g.fillRect(JAR.x - 240, 450, 480, 480);
        RM.jar(g, JAR.x, JAR.y, JAR.s, { cookies: 8 });
        for (let i = 0; i < 5; i++) {
          const a = t * 1.6 + i / 5 * TAU, pulse = 0.6 + 0.4 * Math.sin(t * 9 + i * 2);
          RM.star(g, JAR.x + Math.cos(a) * 115, 690 + Math.sin(a) * 85, 14 * pulse, '#fff7a8', 4, t);
        }
      },
    });
    RM.speedLines(ctx, 540, 960, 0.35, 9, 'rgba(255,240,190,0.6)');
  });

  // S5 — PLAN: evil grin, hand rub, light bulb
  shot(11.8, 14.0, (ctx, lt, t) => {
    const rub = Math.sin(t * 22) * 0.15;
    const r = seatedRudy(t, { expr: 'evil', look: [0.4, -0.3], armL: [-0.25, 1.45 + rub], armR: [0.25, -1.45 + rub], bob: Math.sin(t * 6) * 4 });
    const s = r.s;
    kitchen(ctx, t, {
      mode: 'day', cam: camLerp({ x: 445, y: 960, z: 1.9 }, { x: 445, y: 940, z: 2.15 }, ease(lt / 2.2)),
      body: (g) => {
        g.save(); g.fillStyle = 'rgba(40,10,60,0.18)'; g.fillRect(0, 0, 1300, 1920); g.restore();
        drawChar(g, seatedMia(t, { expr: 'smug', armR: [0.7, 2.6], holdR: (g2) => RM.juice(g2) }), t);
        drawChar(g, r, t); RM.table(g);
        const bk = clamp((t - 12.5) / 0.35);
        if (bk > 0) RM.bulb(g, 445 + 140, 1540 - (322 + 90 + 120) * s + (1 - back(bk)) * 60, 70 * back(bk), bk);
      },
    });
  });

  // S6 — Mia sips her juice and watches him. She knows.
  shot(14.0, 16.4, (ctx, lt, t) => {
    const up = ease(seg(t, 15.2, 15.45));
    const m = seatedMia(t, {
      expr: t < 15.45 ? 'smug' : 'sneaky', look: t < 15.2 ? [1, 0.1] : [lerp(1, 0.9, up), lerp(0.1, -0.9, up)],
      armR: [0.55, 3.05], holdR: (g2) => { g2.save(); g2.translate(-4, 40); RM.juice(g2); g2.restore(); },
      headTilt: -0.06,
    });
    kitchen(ctx, t, {
      mode: 'day', cam: camLerp({ x: 200, y: 1040, z: 2.4 }, { x: 200, y: 1030, z: 2.65 }, ease(lt / 2.4)),
      body: (g) => { drawChar(g, m, t); drawChar(g, seatedRudy(t, { expr: 'evil', look: [0.5, -0.3] }), t); RM.table(g); },
    });
  });

  // S7 — time-lapse: afternoon → 2 AM, kitchen empties and goes dark
  shot(16.4, 18.6, (ctx, lt, t) => {
    const mix = ease(seg(t, 16.7, 17.9));
    const c = kitchen(ctx, t, {
      mode: 'day', mode2: 'night', mix, cam: camLerp({ x: 650, y: 960, z: 1.0 }, { x: 620, y: 1000, z: 1.12 }, ease(lt / 2.2)),
      body: (g) => {
        // kids leave the table during the time-lapse (ghosted)
        const go = seg(t, 16.4, 17.0);
        if (go < 1) { g.globalAlpha = 1 - go; drawChar(g, seatedMia(t, { expr: 'sleepy' }), t); drawChar(g, seatedRudy(t, { expr: 'sleepy' }), t); g.globalAlpha = 1; }
        RM.table(g);
      },
    });
    darkness(ctx, 0.78 * ease(seg(t, 17.3, 18.5)), [windowGlow(c)]);
    // clock highlight
    const [x, y] = w2s(c, RM.CLOCK[0], RM.CLOCK[1]);
    const g = ctx.createRadialGradient(x, y, 10, x, y, 160);
    g.addColorStop(0, 'rgba(255,255,220,0.35)'); g.addColorStop(1, 'rgba(255,255,220,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 160, y - 160, 320, 320);
  });

  // S8 — 2 AM: Rudy tiptoes in with a flashlight (mystery light next door!)
  shot(18.6, 21.8, (ctx, lt, t) => {
    const k = seg(t, 18.7, 21.5);
    const x = lerp(100, 520, k);
    const sn = RM.sneak(k * 14);
    const rudy = Object.assign({}, sn, {
      kind: 'rudy', x, y: 1345, s: sR(1345), expr: 'sneaky', look: [0.8, -0.2], lean: 0.12,
      armR: [1.25, 2.2 + Math.sin(t * 7) * 0.1], armL: [0.8, 1.6], holdL: (g) => RM.flashlight(g), blink: RM.blinkAt(t, 1),
    });
    const c = kitchen(ctx, t, {
      mode: 'night', cam: { x: 470, y: 1040, z: 1.16 },
      body: (g) => { drawChar(g, rudy, t); RM.table(g); },
    });
    const h = rudy._headScr, hand = rudy._handScr || [0, 0];
    darkness(ctx, 0.8, [windowGlow(c), { x: h[0], y: h[1], r: h[2] * 2.2, k: 0.85 }, { cone: true, from: hand, dir: -0.25, len: 900, spread: 0.32 }]);
    atticLight(ctx, c, t, 19.7, 20.75);
  });

  // S9 — montage: drags a chair, stacks a crate and a book
  shot(21.8, 24.2, (ctx, lt, t) => {
    const drag = ease(seg(t, 21.8, 22.6));
    const chairX = lerp(520, STACK.x, drag);
    const crate = seg(t, 22.65, 22.85), book = seg(t, 23.05, 23.22);
    const proud = t > 23.4;
    const rx = drag < 1 ? chairX - 200 : lerp(STACK.x - 200, 560, ease(seg(t, 22.6, 22.9)));
    const w = RM.walk(t * 9, drag < 1 ? 0.35 : 0);
    const rudy = Object.assign({}, drag < 1 ? w : {}, {
      kind: 'rudy', x: rx, y: 1380, s: sR(1380), expr: proud ? 'grin' : (drag < 1 ? 'growl' : 'sneaky'),
      exprMod: drag < 1 ? { mouth: 'growl', brow: [0.4, 0.4, 4] } : null,
      lean: drag < 1 ? -0.18 : 0, armR: drag < 1 ? [1.6, 1.6] : proud ? ARMS.hips.R : [0.4, 1.2],
      armL: proud ? ARMS.hips.L : [0.8, 1.6], holdL: proud ? null : (g) => RM.flashlight(g),
      look: [1, -0.3], blink: RM.blinkAt(t, 1), bob: proud ? Math.abs(Math.sin(t * 10)) * 6 : (drag < 1 ? w.bob : 0),
    });
    if (rudy.expr === 'growl') rudy.expr = 'normal';
    const c = kitchen(ctx, t, {
      mode: 'night', cam: { x: 760, y: 1010, z: 1.3 }, shake: (crate > 0.95 && t < 22.95) || (book > 0.95 && t < 23.32) ? 6 : 0,
      body: (g) => {
        stack(g, { chairX, crate: crate > 0 ? crate : 0, crateT: t - 22.85, book: book > 0 ? book : 0, t });
        drawChar(g, rudy, t);
      },
    });
    const h = rudy._headScr;
    const [sx, sy] = w2s(c, STACK.x, 1050);
    darkness(ctx, 0.74, [windowGlow(c), { x: h[0], y: h[1], r: h[2] * 2.4 }, { x: sx, y: sy, r: 420, k: 0.85 }]);
  });

  // S10 — the climb + scared close-up on the wobbly tower
  shot(24.2, 26.6, (ctx, lt, t) => {
    const wob = Math.sin(t * 13) * 0.035 * (t > 24.9 ? 1 : 0.4);
    if (t < 25.2) {
      const k = ease(seg(t, 24.2, 25.0));
      const rudy = {
        kind: 'rudy', x: lerp(STACK.x - 110, TOP.x, k), y: lerp(1360, TOP.y, k) - Math.sin(k * Math.PI) * 120, s: lerp(sR(1360), TOP.s, k),
        expr: 'scared', armL: [-2.6, -2.9], armR: [2.6, 2.9], legL: [0.6, -0.4], legR: [-0.2, -0.4], look: [0, -1],
        sq: k > 0.95 ? 0.08 : 0, blink: 0, holdL: (g) => RM.flashlight(g),
      };
      const c = kitchen(ctx, t, {
        mode: 'night', cam: { x: 800, y: 900, z: 1.3 },
        body: (g) => stack(g, { crate: 1, book: 1, rot: wob, rudy, t }),
      });
      const h = rudy._headScr;
      darkness(ctx, 0.72, [windowGlow(c), { x: h[0], y: h[1], r: h[2] * 2.6 }, { cone: true, from: rudy._handScr || [0, 0], dir: -1.2, len: 800, spread: 0.3 }]);
    } else {
      const rudy = {
        kind: 'rudy', x: TOP.x, y: TOP.y, s: TOP.s, expr: 'scared', look: [0, 0.9],
        armL: [-1.5, -1.9], armR: [1.5, 1.9], legL: [0.06, 0.02], legR: [-0.06, -0.02], holdL: (g) => RM.flashlight(g), shake: 1.5,
      };
      const c = kitchen(ctx, t, {
        mode: 'night', cam: camLerp({ x: TOP.x, y: 640, z: 2.5 }, { x: TOP.x, y: 640, z: 2.9 }, ease((t - 25.2) / 1.4)),
        body: (g) => stack(g, { crate: 1, book: 1, rot: wob * 2, rudy, t }),
      });
      const h = rudy._headScr;
      darkness(ctx, 0.7, [{ x: h[0], y: h[1], r: h[2] * 2.4, k: 0.95 }]);
    }
  });

  // S11 — opens the lid, reaches in... empty! Only Mia's doodle.
  shot(26.6, 29.0, (ctx, lt, t) => {
    if (t < 28.2) {
      const lid = ease(seg(t, 26.7, 27.0));
      const reach = ease(seg(t, 27.05, 27.35));
      const feel = t > 27.5;
      const rudy = {
        kind: 'rudy', x: TOP.x, y: TOP.y, s: TOP.s, expr: feel ? 'confused' : 'evil', look: [0.9, -0.5],
        armR: [lerp(2.6, 2.2, reach), lerp(2.9, 1.9, reach) + (feel ? Math.sin(t * 18) * 0.25 : 0)], armL: [-1.6, -2.6],
        holdL: (g) => RM.flashlight(g), blink: RM.blinkAt(t, 1),
      };
      const c = kitchen(ctx, t, {
        mode: 'night', cam: { x: 860, y: 700, z: 1.85 }, jar: false,
        body: (g) => {
          stack(g, { crate: 1, book: 1, rot: Math.sin(t * 9) * 0.01, rudy, t });
          RM.jar(g, JAR.x, JAR.y, JAR.s, { cookies: 0, lid: lid, note: true });
        },
      });
      const h = rudy._headScr;
      const [jx, jy] = w2s(c, JAR.x, 690);
      darkness(ctx, 0.72, [windowGlow(c), { x: h[0], y: h[1], r: h[2] * 2.3 }, { x: jx, y: jy, r: 330, k: 0.95 }]);
    } else {
      // insert: the note in the flashlight circle
      const k = seg(t, 28.2, 29.0);
      ctx.fillStyle = '#05060f'; ctx.fillRect(0, 0, 1080, 1920);
      ctx.save();
      ctx.beginPath(); ctx.arc(540, 900, 430, 0, TAU); ctx.clip();
      ctx.fillStyle = '#cdecff'; ctx.fillRect(0, 0, 1080, 1920);
      // jar glass bottom + crumbs
      ctx.fillStyle = 'rgba(150,200,230,0.5)'; ctx.fillRect(0, 1150, 1080, 200);
      for (let i = 0; i < 14; i++) { const r = RM.rng(i + 3); RM.cookie(ctx, 200 + r() * 680, 1180 + r() * 100, 8 + r() * 6); }
      RM.note(ctx, 540, 900, 1.8 + k * 0.25, -0.08 + Math.sin(t * 3) * 0.02);
      const g = ctx.createRadialGradient(540, 900, 200, 540, 900, 440);
      g.addColorStop(0, 'rgba(255,240,170,0.15)'); g.addColorStop(1, 'rgba(0,0,0,0.55)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 1080, 1920);
      ctx.restore();
      ctx.beginPath(); ctx.arc(540, 900, 430, 0, TAU); ctx.lineWidth = 10; ctx.strokeStyle = INK; ctx.stroke();
    }
  });

  // S12 — CLICK. Lights on. (the hook moment)
  shot(29.0, 31.0, (ctx, lt, t) => {
    caughtFrame(ctx, t, lt);
    if (lt < 0.1) { ctx.fillStyle = `rgba(255,250,220,${0.6 * (1 - lt / 0.1)})`; ctx.fillRect(0, 0, 1080, 1920); }
  });

  // S13 — Mom in the doorway: furious
  shot(31.0, 33.0, (ctx, lt, t) => {
    const mom = {
      kind: 'mom', x: 120, y: 1380, s: sMom(1380), expr: 'angry', blink: 0, look: [0.8, -0.3],
      armL: [-0.55, -0.15], armR: [0.55, 0.15], sq: lt < 0.3 ? -Math.sin(lt / 0.3 * Math.PI) * 0.07 : 0,
      headDY: lt < 0.3 ? -Math.sin(lt / 0.3 * Math.PI) * 30 : 0, shake: 2.5,
    };
    kitchen(ctx, t, {
      mode: 'nightlit', cam: camLerp({ x: 150, y: 950, z: 1.6 }, { x: 150, y: 930, z: 1.8 }, easeOut(lt / 2)), shake: 7 * (1 - clamp(lt / 1.2)) + 2,
      body: (g) => drawChar(g, mom, t),
    });
    RM.burst(ctx, 820, 560, 150 * back(clamp((lt - 0.05) / 0.3)), 0.2, '!!', '#ff5b3a', '#ffe14d');
  });

  // S14 — the tower wobbles... CRASH
  shot(33.0, 34.8, (ctx, lt, t) => {
    const wob = t < 33.6 ? Math.sin(t * 26) * 0.07 * seg(t, 33.0, 33.6) : 0;
    const fall = seg(t, 33.6, 34.05);
    const landed = t >= 34.05;
    const fx = RM.easeIn(fall);
    const rudy = landed
      ? { kind: 'rudy', x: 560, y: 1440, s: sR(1440), rot: 1.5, expr: 'dizzy', armL: [-1.8, -1.4], armR: [1.8, 2.2], legL: [0.5, 0.3], legR: [-0.3, 0.2], noShadow: true }
      : {
          kind: 'rudy', x: lerp(TOP.x, 560, fx), y: lerp(TOP.y, 1440, fx) - Math.sin(fall * Math.PI) * 60, s: lerp(TOP.s, sR(1440), fx), rot: 1.5 * fx + (t < 33.6 ? wob : 0),
          expr: 'scream', armL: [-2.8, -3.0], armR: [2.8, 3.0], legL: [0.7, 0.4], legR: [-0.6, -0.4], blink: 0,
        };
    const sq = landed ? Math.exp(-(t - 34.05) * 10) * 0.25 : 0;
    if (landed) rudy.sq = sq;
    kitchen(ctx, t, {
      mode: 'nightlit', cam: { x: 780, y: 1000, z: 1.18 }, shake: landed && t < 34.5 ? 22 * (1 - seg(t, 34.05, 34.5)) : 0,
      jar: { cookies: 0, lid: 1 },
      body: (g) => {
        if (fall === 0) stack(g, { crate: 1, book: 1, rot: wob, rudy, t });
        else {
          // stack topples apart
          RM.chair(g, STACK.x + fx * 30, STACK.y, STACK.s);
          g.save(); g.translate(STACK.x + fx * 220, lerp(SEAT, 1420, fx)); g.rotate(fx * 1.2); RM.crate(g, 0, 0, STACK.s); g.restore();
          g.save(); g.translate(STACK.x - fx * 260, lerp(CRATE_TOP, 1470, fx)); g.rotate(-fx * 2.4); RM.book(g, 0, 0, STACK.s); g.restore();
          drawChar(g, rudy, t);
        }
        if (landed) RM.dust(g, 760, 1460, seg(t, 34.05, 34.75), 5);
      },
    });
    if (landed && t < 34.4) RM.burst(ctx, 540, 1150, 220 * back(seg(t, 34.05, 34.25)), -0.1, '', '#fff', '#ffe14d');
  });

  // S15 — whip to the table: Mia, in the light, with THE cookie
  shot(34.8, 38.2, (ctx, lt, t) => {
    const bites = t < 36.1 ? 0 : t < 36.4 ? 1 : 2;
    let expr = 'smug';
    if (t >= 36.1 && t < 36.72) expr = 'chew';
    if (t >= 37.7) expr = 'wink';
    const toMouth = (t >= 35.95 && t < 36.2) || (t >= 36.28 && t < 36.45) ? 1 : 0;
    const m = seatedMia(t, {
      expr, look: expr === 'smug' ? [0.9, 0.2] : [0, 0], headTilt: expr === 'wink' ? -0.12 : -0.04,
      armR: toMouth ? [0.4, 3.2] : [0.75, 2.5], holdR: (g) => RM.cookie(g, 6, -12, 34, bites),
      armL: [-0.2, 1.3],
    });
    kitchen(ctx, t, {
      mode: 'nightlit', cam: camLerp({ x: 230, y: 1080, z: 2.1 }, { x: 230, y: 1090, z: 2.35 }, ease(lt / 2.8)), whip: lt / 0.22,
      jar: { cookies: 0, lid: 1 },
      body: (g) => { drawChar(g, m, t); RM.table(g); },
    });
    if (lt < 0.22) { ctx.save(); ctx.globalAlpha = 1 - lt / 0.22; for (let i = 0; i < 30; i++) { const r = RM.rng(i); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(0, r() * 1920, 1080, 4 + r() * 10); } ctx.restore(); }
    if (t >= 37.7) {
      const k = seg(t, 37.7, 38.0);
      RM.star(ctx, 760, 760, 50 * back(k), '#fff7a8', 4, t * 2);
      RM.star(ctx, 830, 860, 28 * back(seg(t, 37.8, 38.1)), '#fff7a8', 4, -t * 2);
    }
    if (t >= 36.1 && t < 36.9) { // crumbs
      const k = seg(t, 36.1, 36.9);
      for (let i = 0; i < 8; i++) { const r = RM.rng(i + 40); RM.cookie(ctx, 600 + (r() - 0.5) * 300 * k, 1080 + k * 500 * r(), 8 + r() * 6); }
    }
  });

  // S16 — Mom turns on Mia → instant innocent face → Mom melts. Rudy cries on the floor.
  shot(38.2, 41.3, (ctx, lt, t) => {
    const cute = t >= 39.05;
    const melt = t >= 39.6;
    const turnRudy = t >= 40.05;
    const mom = {
      kind: 'mom', x: 640, y: 1360, s: sMom(1360), face: turnRudy ? 1 : -1, expr: melt && !turnRudy ? 'melt' : turnRudy ? 'stern' : 'stern',
      armL: melt && !turnRudy ? ARMS.cheeks.L : ARMS.hips.L, armR: turnRudy ? [1.5, 1.6] : melt ? ARMS.cheeks.R : ARMS.hips.R,
      blink: RM.blinkAt(t, 3), bob: melt && !turnRudy ? Math.sin(t * 10) * 4 : 0, look: turnRudy ? [0.6, 0.6] : [0.6, 0.2],
    };
    const m = seatedMia(t, {
      expr: cute ? 'innocent' : 'chew', armR: [0.75, 2.5], holdR: (g) => RM.cookie(g, 6, -12, 34, 2), look: [0.4, -0.2],
      sq: t >= 39.05 && t < 39.25 ? Math.sin(seg(t, 39.05, 39.25) * Math.PI) * 0.06 : 0,
    });
    const rudy = { kind: 'rudy', x: 1080, y: 1500, s: sR(1500), rot: -1.5, expr: 'cry', armL: [-1.8, -1.4], armR: [1.8, 2.2], legL: [0.5, 0.3], legR: [-0.3, 0.2], noShadow: true };
    kitchen(ctx, t, {
      mode: 'nightlit', cam: { x: 530, y: 1080, z: 1.1 }, jar: { cookies: 0, lid: 1 },
      body: (g) => {
        RM.chair(g, STACK.x + 30, STACK.y, STACK.s);
        g.save(); g.translate(STACK.x + 220, 1420); g.rotate(1.2); RM.crate(g, 0, 0, STACK.s); g.restore();
        drawChar(g, mom, t);
        drawChar(g, m, t); RM.table(g); drawChar(g, rudy, t);
        if (melt && !turnRudy) for (let i = 0; i < 4; i++) {
          const k = (t - 39.6) * 0.9 + i * 0.25;
          const hx = 600 + Math.sin(k * 6 + i) * 40, hy = 700 - k * 300;
          g.save(); g.translate(hx, hy); g.scale(2.2, 2.2);
          g.beginPath(); g.moveTo(0, 8); g.bezierCurveTo(-16, -4, -8, -16, 0, -8); g.bezierCurveTo(8, -16, 16, -4, 0, 8); RM.blob(g, '#ff6fa8', 3); g.restore();
        }
      },
    });
  });

  // S17 — scoreboard: MIA 1 – RUDY 0
  shot(41.3, 43.9, (ctx, lt, t) => {
    const bg = ctx.createLinearGradient(0, 0, 0, 1920);
    bg.addColorStop(0, '#2b1857'); bg.addColorStop(1, '#5a2a8e');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 1080, 1920);
    RM.speedLines(ctx, 540, 900, 0.35, 11, 'rgba(255,255,255,0.25)');
    const k = back(clamp(lt / 0.4));
    ctx.save(); ctx.translate(540, 900); ctx.scale(k, k);
    // wooden board
    RM.rect(ctx, -470, -380, 940, 760, '#8a5a2b', 10, 30);
    RM.rect(ctx, -430, -340, 860, 680, '#2f5d46', 8, 18);
    ctx.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < 6; i++) ctx.fillRect(-420, -300 + i * 110, 840, 30);
    // heads
    ctx.save(); ctx.translate(-220, -60); ctx.scale(1.15, 1.15);
    drawChar(ctx, { kind: 'mia', x: 0, y: 260, s: 1, expr: lt > 1.2 ? 'wink' : 'smug', noLegs: true, noShadow: true, bob: Math.sin(t * 5) * 4 }, t);
    ctx.restore();
    ctx.save(); ctx.translate(220, -60); ctx.scale(1.05, 1.05);
    drawChar(ctx, { kind: 'rudy', x: 0, y: 330, s: 1, expr: 'cry', noLegs: true, noShadow: true }, t);
    ctx.restore();
    // crown on Mia
    const ck = back(clamp((lt - 0.6) / 0.35));
    ctx.save(); ctx.translate(-220, -300 - (1 - ck) * 200); ctx.scale(ck, ck);
    RM.poly(ctx, [[-60, 30], [-70, -30], [-30, 0], [0, -46], [30, 0], [70, -30], [60, 30]]); RM.blob(ctx, '#ffd23f', 7);
    ctx.restore();
    // score
    ctx.font = '900 210px Montserrat'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 22; ctx.strokeStyle = INK;
    const pop = 1 + 0.25 * Math.max(0, 1 - Math.abs(lt - 0.9) * 5);
    ctx.save(); ctx.translate(-220, 230); ctx.scale(pop, pop); ctx.strokeText('1', 0, 0); ctx.fillStyle = '#ffe14d'; ctx.fillText('1', 0, 0); ctx.restore();
    ctx.strokeText('0', 220, 230); ctx.fillStyle = '#fff'; ctx.fillText('0', 220, 230);
    ctx.strokeText('\u2013', 0, 220); ctx.fillText('\u2013', 0, 220);
    ctx.restore();
    // confetti
    const r = RM.rng(77);
    for (let i = 0; i < 60; i++) {
      const x = r() * 1080, sp = 300 + r() * 400, y = -50 + ((lt * sp + r() * 1920) % 2000);
      ctx.save(); ctx.translate(x + Math.sin(lt * 3 + i) * 30, y); ctx.rotate(lt * 4 + i);
      ctx.fillStyle = ['#ffe14d', '#ff5b8a', '#4dd0ff', '#7be37b', '#ff9f1c'][i % 5]; ctx.fillRect(-9, -5, 18, 10); ctx.restore();
    }
  });

  // S18 — teaser: next door's attic window lights up... someone is watching
  shot(43.9, 46.1, (ctx, lt, t) => {
    const k = ease(clamp(lt / 2.2));
    const sky = ctx.createLinearGradient(0, 0, 0, 1920);
    sky.addColorStop(0, '#060a24'); sky.addColorStop(1, '#25306a');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 1080, 1920);
    ctx.save(); ctx.translate(540, 1000); const z = 1 + k * 0.25; ctx.scale(z, z); ctx.translate(-540, -1000);
    const r = RM.rng(5);
    for (let i = 0; i < 80; i++) { ctx.fillStyle = `rgba(255,255,230,${0.3 + r() * 0.7})`; ctx.fillRect(r() * 1080, r() * 800, 3, 3); }
    ctx.beginPath(); ctx.arc(860, 260, 80, 0, TAU); ctx.fillStyle = '#fff6c9'; ctx.fill();
    // house
    RM.rect(ctx, 190, 900, 700, 1100, '#3a3360', 8);
    RM.poly(ctx, [[140, 900], [540, 480], [940, 900]]); RM.blob(ctx, '#4a2632', 8);
    const on = lt > 0.5 ? (0.75 + 0.25 * Math.sin(t * 40) * Math.sin(t * 11)) : 0;
    const wx = 470, wy = 640;
    if (on) {
      const g = ctx.createRadialGradient(wx + 70, wy + 70, 0, wx + 70, wy + 70, 300);
      g.addColorStop(0, `rgba(255,210,110,${0.55 * on})`); g.addColorStop(1, 'rgba(255,210,110,0)');
      ctx.fillStyle = g; ctx.fillRect(wx - 230, wy - 230, 600, 600);
    }
    RM.rect(ctx, wx, wy, 140, 140, on ? '#ffd36b' : '#141a35', 8);
    if (on) {
      ctx.fillStyle = '#1a1020';
      ctx.beginPath(); ctx.arc(wx + 70, wy + 82, 28, 0, TAU); ctx.fill();
      ctx.fillRect(wx + 30, wy + 108, 80, 32);
      ctx.fillRect(wx + 46, wy + 34, 48, 24); ctx.fillRect(wx + 36, wy + 54, 68, 8);
      // glinting eyes
      ctx.fillStyle = '#fff'; ctx.fillRect(wx + 56, wy + 78, 9, 5); ctx.fillRect(wx + 76, wy + 78, 9, 5);
    }
    RM.line(ctx, wx + 70, wy, wx + 70, wy + 140, 6); RM.line(ctx, wx, wy + 70, wx + 140, wy + 70, 6);
    // windows below dark
    RM.rect(ctx, 270, 1100, 160, 190, '#141a35', 7); RM.rect(ctx, 650, 1100, 160, 190, '#141a35', 7);
    RM.rect(ctx, 470, 1500, 140, 300, '#2a1f3a', 7);
    ctx.restore();
    // Rudy + Mia peeking up from the bottom edge
    const pk = back(clamp((lt - 0.7) / 0.4));
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 1080, 1920); ctx.clip();
    drawChar(ctx, { kind: 'rudy', x: 330, y: 1920 + 420 - pk * 330, s: 1.25, expr: 'scared', look: [0.3, -1], noLegs: true, noShadow: true }, t);
    drawChar(ctx, { kind: 'mia', x: 760, y: 1920 + 340 - pk * 300, s: 1.25, expr: 'confused', look: [-0.3, -1], noLegs: true, noShadow: true }, t);
    ctx.restore();
    // question mark burst
    RM.burst(ctx, 820, 470, 120 * back(clamp((lt - 1.0) / 0.3)), 0.12, '?', '#ffe14d', '#8e44d8');
    // fade out last frames
    if (lt > 2.0) { ctx.fillStyle = `rgba(0,0,0,${seg(lt, 2.0, 2.2)})`; ctx.fillRect(0, 0, 1080, 1920); }
  });

  RM.shots = shots;

  // ---------- on-screen text (voiced version) ----------
  function label(ctx, text, x, y, size, rot, k, fill = '#fff', stroke = INK) {
    if (k <= 0) return;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(k, k);
    ctx.font = `700 ${size}px Poppins`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.22; ctx.strokeStyle = stroke; ctx.strokeText(text, 0, 0);
    ctx.fillStyle = fill; ctx.fillText(text, 0, 0);
    ctx.restore();
  }
  RM.label = label;

  function overlays(ctx, t) {
    // PLAN #1 stamp on "Relax. I've got a plan."
    if (t >= 12.55 && t < 14.0) {
      const k = back(seg(t, 12.55, 12.8));
      ctx.save(); ctx.translate(540, 300); ctx.rotate(-0.08); ctx.scale(k, k);
      RM.rect(ctx, -270, -85, 540, 170, '#ff4b3a', 10, 22);
      ctx.restore();
      label(ctx, 'PLAN #1', 540, 306, 118, -0.08, k, '#ffe14d');
    }
    // A/B question on the scoreboard
    if (t >= 41.9 && t < 43.9) {
      const k = (i) => back(seg(t, 41.9 + i * 0.12, 42.2 + i * 0.12));
      label(ctx, 'WOULD YOU...', 540, 150, 76, 0, k(0));
      label(ctx, 'A) BUILD THE TOWER', 540, 255, 64, 0, k(1), '#ffe14d');
      label(ctx, 'B) EAT IT EARLY', 540, 345, 64, 0, k(2), '#7fe0ff');
      label(ctx, 'COMMENT A OR B', 540, 1390, 70, 0, k(3));
      const bk = k(3);
      if (bk > 0) { ctx.save(); ctx.translate(540, 1470 + Math.sin(t * 8) * 8); ctx.scale(bk, bk); RM.poly(ctx, [[-34, -20], [34, -20], [0, 26]]); RM.blob(ctx, '#ffe14d', 7); ctx.restore(); }
    }
    // teaser title
    if (t >= 43.9) {
      const k = back(seg(t, 44.0, 44.3));
      label(ctx, 'TOMORROW:', 540, 170, 70, -0.04, k, '#ffe14d');
      label(ctx, "WHO'S IN THE ATTIC?", 540, 265, 76, -0.04, back(seg(t, 44.15, 44.45)));
    }
    // captions: one big word at a time, lower middle
    const C = RM.CAPTIONS || [];
    for (let i = 0; i < C.length; i++) {
      const c = C[i];
      const next = C[i + 1];
      const end = next && next.t0 - c.t1 < 0.25 ? next.t0 : c.t1 + 0.12;
      if (t >= c.t0 && t < end) {
        const w = c.w.toUpperCase();
        ctx.font = '700 132px Poppins';
        const width = ctx.measureText(w).width;
        const size = width > 940 ? 132 * 940 / width : 132;
        const pop = 1 + 0.18 * (1 - easeOut(seg(t, c.t0, c.t0 + 0.09)));
        const shout = /[A-Z]{3,}/.test(c.w) || c.w.endsWith('!');
        // keep words off faces: shot-specific caption height
        const cy = t >= 43.9 ? 1330 : t >= 41.3 ? 1700 : t >= 38.2 ? 1740 : 1500;
        label(ctx, w, 540, cy, size, 0, pop, shout ? '#ffe14d' : '#fff');
        break;
      }
    }
  }

  RM.render = function (ctx, t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 1080, 1920);
    let s = shots[shots.length - 1];
    for (const sh of shots) if (t >= sh.t0 && t < sh.t1) { s = sh; break; }
    ctx.save();
    s.fn(ctx, t - s.t0, t);
    ctx.restore();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // vignette
    const v = ctx.createRadialGradient(540, 960, 600, 540, 960, 1200);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.32)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, 1080, 1920);
    overlays(ctx, t);
  };
})();
