/* Rudy & Mia — Episode 2: "Something Lives in Our Attic" (voiced, ~35 s).
 * RM.render(ctx, t) draws the frame at time t (seconds). Pure function of t.
 */
(function () {
  const RM = window.RM;
  const { clamp, lerp, seg, ease, easeOut, back, drawChar, ARMS, INK } = RM;
  const TAU = Math.PI * 2;
  RM.DURATION = 35.0;

  // kitchen perspective (from sets.js) and hallway perspective (from hallway.js)
  const KP = (y) => (1.2 * (y - 820)) / 430;
  const sR = (y) => 0.85 * KP(y), sM = (y) => 0.85 * KP(y);
  const hp = (X, z, kind) => {
    const [x, y] = RM.H_P3(X, 0, z);
    const s = RM.H_SCALE(y) * (kind === 'mom' ? 1 : 0.85);
    return { x, y, s };
  };
  const TRAP = (() => { const p = RM.H_P3(0, 0, 0.78); return { x: p[0], y: p[1], s: 1.25 }; })();
  const RUDY_HIDE = hp(-0.5, 0.62, 'rudy');

  // ---------- camera ----------
  function camFix(c) {
    const z = Math.max(1, c.z);
    const hw = 540 / z, hh = 960 / z;
    return { x: clamp(c.x, hw, 1300 - hw), y: clamp(c.y, hh, 1920 - hh), z };
  }
  const camLerp = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k) });
  const shakeAt = (t, amp) => [Math.sin(t * 91) * amp + Math.sin(t * 53) * amp * 0.5, Math.cos(t * 77) * amp + Math.sin(t * 41) * amp * 0.5];
  const w2s = (c, x, y) => [540 + (x - c.x) * c.z + (c.sx || 0), 960 + (y - c.y) * c.z + (c.sy || 0)];

  /** Draw a set (kitchen or hallway) through the camera. o: {set, mode, cam, shake, whip, body, dark, lights(c), post} */
  function scene(ctx, t, o) {
    const c = camFix(o.cam);
    const [sx, sy] = o.shake ? shakeAt(t, o.shake) : [0, 0];
    const wx = o.whip != null ? (1 - easeOut(clamp(o.whip))) * 700 : 0;
    c.sx = sx + wx; c.sy = sy;
    const xf = () => ctx.setTransform(c.z, 0, 0, c.z, 540 - c.x * c.z + sx + wx, 960 - c.y * c.z + sy);
    ctx.save(); xf();
    if (o.set === 'kitchen') {
      ctx.drawImage(RM.kitchen(o.mode), 0, 0);
      RM.clockFace(ctx, RM.CLOCK[0], RM.CLOCK[1], RM.CLOCK[2], (7.5 / 12) * TAU, 0.5 * TAU);
    } else {
      ctx.drawImage(RM.hallway(o.mode), 0, 0);
      if (o.mode2 && o.mix > 0) { ctx.globalAlpha = o.mix; ctx.drawImage(RM.hallway(o.mode2), 0, 0); ctx.globalAlpha = 1; }
      RM.hatch(ctx, o.hatch || 0, 0, t);
    }
    if (o.body) o.body(ctx);
    ctx.restore();
    if (o.dark) darkness(ctx, o.dark, o.lights ? o.lights(c) : []);
    if (o.post) { ctx.save(); xf(); o.post(ctx, c); ctx.restore(); }
    return c;
  }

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
      if (!L) continue;
      if (L.cone) {
        const [x, y] = L.from, a = L.dir, len = L.len, sp = L.spread;
        const g = d.createRadialGradient(x, y, 10, x, y, len);
        g.addColorStop(0, `rgba(0,0,0,${L.k || 0.95})`); g.addColorStop(0.7, `rgba(0,0,0,${(L.k || 0.95) * 0.8})`); g.addColorStop(1, 'rgba(0,0,0,0)');
        d.fillStyle = g; d.beginPath(); d.moveTo(x, y); d.arc(x, y, len, a - sp, a + sp); d.closePath(); d.fill();
      } else {
        const g = d.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r);
        g.addColorStop(0, `rgba(0,0,0,${L.k || 0.9})`); g.addColorStop(1, 'rgba(0,0,0,0)');
        d.fillStyle = g; d.fillRect(L.x - L.r, L.y - L.r, L.r * 2, L.r * 2);
      }
    }
    ctx.drawImage(dk, 0, 0);
    for (const L of lights) if (L && L.cone) {
      const [x, y] = L.from;
      const g = ctx.createRadialGradient(x, y, 10, x, y, L.len);
      g.addColorStop(0, 'rgba(255,230,140,0.28)'); g.addColorStop(1, 'rgba(255,230,140,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, L.len, L.dir - L.spread, L.dir + L.spread); ctx.closePath(); ctx.fill();
    }
  }
  const moon = (c) => { const [x, y] = w2s(c, 650, 820); return { x, y, r: 420 * c.z, k: 0.5 }; };
  const headLight = (ch, k = 2.3, a = 0.85) => ch._headScr ? { x: ch._headScr[0], y: ch._headScr[1], r: ch._headScr[2] * k, k: a } : null;

  // glowing eyes in the hatch, drawn over the darkness
  function hatchEyes(ctx, t, k, look = 0) {
    if (k <= 0) return;
    const { x0, x1, z0, z1 } = RM.HATCH;
    const a = RM.H_P3(x0, 2, z0), b = RM.H_P3(x1, 2, z0), d = RM.H_P3(x0, 2, z1);
    const cx = (a[0] + b[0]) / 2 + look * 40, cy = a[1] + (d[1] - a[1]) * 0.42;
    const bl = (t % 2.3) > 2.15 ? 0.15 : 1;
    [-1, 1].forEach((sd) => {
      const ex = cx + sd * 34, ey = cy;
      const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, 60);
      g.addColorStop(0, `rgba(255,70,40,${0.75 * k})`); g.addColorStop(0.5, `rgba(255,40,20,${0.3 * k})`); g.addColorStop(1, 'rgba(255,40,20,0)');
      ctx.fillStyle = g; ctx.fillRect(ex - 60, ey - 60, 120, 120);
      ctx.save(); ctx.translate(ex, ey); ctx.scale(1, bl);
      ctx.beginPath(); ctx.ellipse(0, 0, 17, 12, sd * -0.25, 0, TAU); ctx.fillStyle = `rgba(230,30,20,${k})`; ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 0, 11, 8, sd * -0.25, 0, TAU); ctx.fillStyle = `rgba(255,226,70,${k})`; ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 0, 3.5, 9, 0, 0, TAU); ctx.fillStyle = `rgba(20,10,0,${k})`; ctx.fill();
      ctx.restore();
    });
  }

  // ---------- reusable character states ----------
  const seatedMia = (t, o = {}) => Object.assign({ kind: 'mia', x: 150, y: 1540, s: sM(1540), noLegs: true, noShadow: true, blink: RM.blinkAt(t, 2), bob: Math.sin(t * 2.4) * 2 }, o);
  const seatedRudy = (t, o = {}) => Object.assign({ kind: 'rudy', x: 445, y: 1540, s: sR(1540), noLegs: true, noShadow: true, blink: RM.blinkAt(t, 1), bob: Math.sin(t * 2.1 + 1) * 2 }, o);
  const cookieUnder = (g, scale = 1) => RM.cookie(g, TRAP.x, TRAP.y - 14 * scale, 22 * scale);

  // the hook image: dark hallway, hatch open a crack, eyes glowing, Rudy frozen with a flashlight
  function hookFrame(ctx, t, lt) {
    const R = hp(-0.35, 0.6, 'rudy');
    const rudy = {
      kind: 'rudy', x: R.x, y: R.y, s: R.s, expr: 'scared', look: [0.5, -1], blink: 0,
      armL: [1.2, 2.5 + Math.sin(t * 30) * 0.04], armR: [0.3, 1.3], holdL: (g) => RM.flashlight(g), shake: 1.2,
    };
    const cam = camLerp({ x: 580, y: 800, z: 1.2 }, { x: 590, y: 760, z: 1.34 }, ease(clamp(lt / 2.4)));
    scene(ctx, t, {
      set: 'hall', mode: 'night', cam, hatch: 1, shake: lt < 0.5 ? 6 * (1 - lt / 0.5) : 0,
      body: (g) => drawChar(g, rudy, t),
      dark: 0.84, lights: (c) => [moon(c), headLight(rudy, 2.2), { cone: true, from: rudy._handScr || [0, 0], dir: -1.2, len: 1000, spread: 0.2, k: 0.75 }],
      post: (g) => hatchEyes(g, t, 1, Math.sin(t * 1.3) * 0.3),
    });
  }

  // ---------- shots ----------
  const shots = [];
  const shot = (t0, t1, fn) => shots.push({ t0, t1, fn });

  // S0 HOOK (0–2.4)
  shot(0, 2.4, (ctx, lt, t) => hookFrame(ctx, t, lt));

  // S1 bedroom, 3:00 AM: scratching across the ceiling, eyes follow it (2.4–4.4)
  shot(2.4, 4.4, (ctx, lt, t) => {
    const k = clamp(lt / 1.8);
    const z = 1 + ease(k) * 0.08;
    ctx.save(); ctx.translate(540, 1100); ctx.scale(z, z); ctx.translate(-540, -1100);
    RM.bedroom(ctx, t);
    const sx = lerp(180, 900, k);
    const rudy = {
      kind: 'rudy', x: 540, y: 1960, s: 1.9, noLegs: true, noShadow: true, expr: 'scared', look: [lerp(-0.9, 0.9, k), -1], blink: 0,
      armL: [-0.25, 2.55], armR: [0.25, -2.55], shake: 1.5,
    };
    drawChar(ctx, rudy, t);
    RM.blanket(ctx, t);
    // dust trickling from the ceiling where the scratching is
    const r = RM.rng(3);
    for (let i = 0; i < 14; i++) {
      const ph = (lt * 1.4 + r()) % 1, x0 = sx + (r() - 0.5) * 120;
      ctx.fillStyle = `rgba(230,220,200,${0.8 - ph * 0.6})`; ctx.beginPath(); ctx.arc(x0, 175 + ph * 420, 3 + r() * 4, 0, TAU); ctx.fill();
    }
    ctx.restore();
    darkness(ctx, 0.5, [{ x: 190, y: 460, r: 520, k: 0.6 }, { x: 540, y: 1250, r: 420, k: 0.5 }, { x: 965, y: 1220, r: 220, k: 0.6 }]);
    // onomatopoeia
    const s1 = back(seg(lt, 0.1, 0.3)), s2 = back(seg(lt, 0.9, 1.1));
    RM.label(ctx, 'SCRATCH...', lerp(260, 420, k), 300, 70, -0.08, s1, '#fff');
    RM.label(ctx, 'SCRATCH...', lerp(640, 820, k), 390, 70, 0.08, s2, '#fff');
  });

  // S2 kitchen morning: the plate is empty AGAIN (4.4–6.6)
  shot(4.4, 6.6, (ctx, lt, t) => {
    const rudy = {
      kind: 'rudy', x: 640, y: 1330, s: sR(1330), expr: lt < 0.3 ? 'normal' : 'shock', look: [0.2, 0.3], blink: RM.blinkAt(t, 1),
      armR: [0.9, 2.15], holdR: (g) => { g.save(); g.translate(30, -16); RM.plate(g); g.restore(); }, armL: ARMS.head.L,
      sq: lt < 0.25 ? Math.sin((lt / 0.25) * Math.PI) * 0.06 : 0,
    };
    scene(ctx, t, {
      set: 'kitchen', mode: 'day', cam: camLerp({ x: 660, y: 1000, z: 1.75 }, { x: 660, y: 990, z: 1.95 }, ease(lt / 2.2)),
      body: (g) => drawChar(g, rudy, t),
    });
    RM.burst(ctx, 820, 520, 120 * back(seg(lt, 0.25, 0.5)), 0.15, '?!');
  });

  // S3 Mia sips juice: "Probably a ghost." (6.6–8.5)
  shot(6.6, 8.5, (ctx, lt, t) => {
    const m = seatedMia(t, {
      expr: 'smug', look: [1, 0.1], armR: lt < 0.6 ? [0.55, 3.05] : [0.75, 2.5],
      holdR: (g2) => { g2.save(); g2.translate(-4, lt < 0.6 ? 40 : 0); RM.juice(g2); g2.restore(); }, headTilt: -0.06,
    });
    scene(ctx, t, {
      set: 'kitchen', mode: 'day', cam: camLerp({ x: 230, y: 1040, z: 2.3 }, { x: 230, y: 1030, z: 2.55 }, ease(lt / 1.9)), whip: lt / 0.2,
      body: (g) => { drawChar(g, m, t); drawChar(g, seatedRudy(t, { expr: 'confused', look: [-1, 0] }), t); RM.table(g); },
    });
  });

  // S4 PLAN #2: evil grin, hand rub, light bulb (8.5–10.8)
  shot(8.5, 10.8, (ctx, lt, t) => {
    const rub = Math.sin(t * 22) * 0.15;
    const r = seatedRudy(t, { expr: 'evil', look: [0.4, -0.3], armL: [-0.25, 1.45 + rub], armR: [0.25, -1.45 + rub], bob: Math.sin(t * 6) * 4 });
    scene(ctx, t, {
      set: 'kitchen', mode: 'day', cam: camLerp({ x: 445, y: 960, z: 1.9 }, { x: 445, y: 940, z: 2.15 }, ease(lt / 2.3)),
      body: (g) => {
        g.save(); g.fillStyle = 'rgba(40,10,60,0.18)'; g.fillRect(0, 0, 1300, 1920); g.restore();
        drawChar(g, seatedMia(t, { expr: 'smug', armR: [0.75, 2.5], holdR: (g2) => RM.juice(g2) }), t);
        drawChar(g, r, t); RM.table(g);
        const bk = clamp((t - 9.2) / 0.35);
        if (bk > 0) RM.bulb(g, 445 + 140, 1540 - (322 + 90 + 120) * r.s + (1 - back(bk)) * 60, 70 * back(bk), bk);
      },
    });
  });

  // S5 daytime: the GHOST TRAP under the hatch, cookie as bait (10.8–12.8)
  shot(10.8, 12.8, (ctx, lt, t) => {
    const place = ease(seg(t, 10.9, 11.5));
    const R = hp(0.42, 0.8, 'rudy');
    const proud = t > 11.7;
    const rudy = {
      kind: 'rudy', x: R.x, y: R.y, s: R.s, face: -1, expr: proud ? 'grin' : 'sneaky', look: proud ? [0.2, -0.1] : [0.6, 0.6], blink: RM.blinkAt(t, 1),
      lean: proud ? 0 : 0.35 * (1 - place) + 0.15, armR: proud ? ARMS.hips.R : [lerp(1.6, 1.2, place), lerp(1.4, 1.0, place)], armL: proud ? ARMS.hips.L : ARMS.down.L,
      bob: proud ? Math.abs(Math.sin(t * 9)) * 6 : 0,
    };
    scene(ctx, t, {
      set: 'hall', mode: 'day', cam: camLerp({ x: 700, y: 1200, z: 1.45 }, { x: 680, y: 1180, z: 1.6 }, ease(lt / 2)),
      body: (g) => {
        RM.boxTrap(g, TRAP.x, TRAP.y, TRAP.s, 0, { stringTo: -700 });
        if (place > 0.5) cookieUnder(g, 1.2);
        drawChar(g, rudy, t);
      },
    });
    // arrow + label at the cookie
    const k = back(seg(lt, 0.9, 1.15));
    RM.label(ctx, 'BAIT', 230, 1250, 72, -0.06, k, '#ffe14d');
    if (k > 0) { ctx.save(); ctx.translate(250, 1330); ctx.rotate(0.75); ctx.scale(k, k); RM.poly(ctx, [[0, -14], [80, -14], [80, -32], [120, 0], [80, 32], [80, 14], [0, 14]]); RM.blob(ctx, '#ffe14d', 6); ctx.restore(); }
  });

  // S6 3 AM: Rudy hides with the string; the hatch creaks open... eyes (12.8–15.2)
  shot(12.8, 15.2, (ctx, lt, t) => {
    const open = ease(seg(t, 13.7, 14.4));
    const eyes = seg(t, 14.35, 14.6);
    const rudy = {
      kind: 'rudy', x: RUDY_HIDE.x, y: RUDY_HIDE.y, s: RUDY_HIDE.s, expr: t > 14.4 ? 'scared' : 'sneaky', look: t > 13.9 ? [0.6, -1] : [0.9, 0.2], blink: t > 13.9 ? 0 : RM.blinkAt(t, 1),
      lean: 0.12, armR: [1.3, 1.5], armL: [0.9, 1.3], holdL: (g) => RM.flashlight(g), sq: 0.05,
    };
    scene(ctx, t, {
      set: 'hall', mode: 'night', hatch: open, cam: camLerp({ x: 600, y: 960, z: 1.04 }, { x: 610, y: 930, z: 1.14 }, ease(lt / 2.4)),
      body: (g) => {
        RM.boxTrap(g, TRAP.x, TRAP.y, TRAP.s, 0, { stringTo: (RUDY_HIDE.x - TRAP.x) / TRAP.s + 70 });
        cookieUnder(g, 1.2);
        drawChar(g, rudy, t);
      },
      dark: 0.82, lights: (c) => { const [x, y] = w2s(c, TRAP.x, TRAP.y - 60); return [moon(c), headLight(rudy, 2.1), { x, y, r: 260, k: 0.6 }]; },
      post: (g) => hatchEyes(g, t, eyes, -0.4),
    });
    if (t > 13.75 && t < 14.5) RM.label(ctx, 'CREEEAK...', 700, 220, 74, 0.05, back(seg(t, 13.75, 13.95)), '#fff');
  });

  // S7 something DROPS — Rudy yanks the string — THUD! "GOT YOU!" (15.2–16.8)
  shot(15.2, 16.8, (ctx, lt, t) => {
    const drop = seg(t, 15.2, 15.4);
    const yank = t >= 15.42;
    const box = ease(seg(t, 15.42, 15.52));
    const landed = t >= 15.52;
    const cheer = t >= 15.6;
    const rudy = {
      kind: 'rudy', x: RUDY_HIDE.x + (cheer ? 30 : 0), y: RUDY_HIDE.y, s: RUDY_HIDE.s, expr: cheer ? 'grin' : yank ? 'angry' : 'scared', look: [0.8, -0.2], blink: 0,
      armR: cheer ? ARMS.cheer.R : yank ? [-0.6, -0.3] : [1.3, 1.5], armL: cheer ? ARMS.cheer.L : [0.9, 1.3], holdL: cheer ? null : (g) => RM.flashlight(g),
      lean: yank && !cheer ? -0.25 : 0, bob: cheer ? Math.abs(Math.sin(t * 12)) * 30 : 0, exprMod: cheer ? null : null,
    };
    if (rudy.expr === 'angry') rudy.exprMod = { red: 0, steam: 0 };
    const c = scene(ctx, t, {
      set: 'hall', mode: 'night', hatch: 1, cam: { x: 545, y: 1180, z: 1.22 }, shake: landed && t < 15.9 ? 16 * (1 - seg(t, 15.52, 15.9)) : 0,
      body: (g) => {
        RM.boxTrap(g, TRAP.x, TRAP.y, TRAP.s, box, { stringTo: (RUDY_HIDE.x - TRAP.x) / TRAP.s + 70, t, shake: landed ? 0.6 : 0 });
        if (!landed) cookieUnder(g, 1.2);
        if (drop < 1) { // a dark shape falls from the hatch
          const yy = lerp(420, TRAP.y - 40, RM.easeIn(drop));
          g.beginPath(); g.ellipse(TRAP.x, yy, 40, 46, 0, 0, TAU); g.fillStyle = '#100a18'; g.fill();
        }
        drawChar(g, rudy, t);
        if (landed) RM.dust(g, TRAP.x, TRAP.y, seg(t, 15.52, 16.2), 9);
      },
      dark: 0.8, lights: (c2) => { const [x, y] = w2s(c2, TRAP.x, TRAP.y - 60); return [moon(c2), headLight(rudy, 2.1), { x, y, r: 300, k: 0.65 }]; },
      post: (g) => { if (drop < 1) { const yy = lerp(420, TRAP.y - 40, RM.easeIn(drop)); [-1, 1].forEach((sd) => { g.beginPath(); g.ellipse(TRAP.x + sd * 14, yy - 8, 7, 5, 0, 0, TAU); g.fillStyle = '#ffe14d'; g.fill(); g.lineWidth = 3.5; g.strokeStyle = '#e8261a'; g.stroke(); }); } },
    });
    if (landed && t < 16.0) RM.burst(ctx, 540, 1250, 200 * back(seg(t, 15.52, 15.7)), -0.1, 'THUD!', '#fff', '#ffe14d');
  });

  // S8 the box shakes and growls; Rudy creeps up and lifts the edge (16.8–19.6)
  shot(16.8, 19.6, (ctx, lt, t) => {
    const raise = ease(seg(t, 18.9, 19.5)) * 0.9;
    const R = hp(-0.58, 0.74, 'rudy');
    const rudy = {
      kind: 'rudy', x: R.x, y: R.y, s: R.s, expr: 'scared', look: [0.9, 0.5], blink: RM.blinkAt(t, 1), lean: 0.3, shake: 1,
      armR: [lerp(1.2, 1.7, raise), lerp(1.6, 2.2, raise)], armL: [1.0, 1.9], holdL: (g) => RM.flashlight(g), sq: 0.06,
    };
    scene(ctx, t, {
      set: 'hall', mode: 'night', hatch: 1, cam: camLerp({ x: 500, y: 1360, z: 1.75 }, { x: 520, y: 1380, z: 1.95 }, ease(lt / 2.8)),
      body: (g) => {
        if (raise > 0.05) { g.save(); g.fillStyle = '#05040a'; g.beginPath(); g.ellipse(TRAP.x, TRAP.y - 30, 100, 30 + raise * 40, 0, 0, TAU); g.fill(); g.restore(); }
        RM.boxTrap(g, TRAP.x, TRAP.y, TRAP.s, 1, { t, shake: raise > 0 ? 0.25 : 1, raise });
        drawChar(g, rudy, t);
      },
      dark: 0.8, lights: (c) => [headLight(rudy, 2.0), { cone: true, from: rudy._handScr || [0, 0], dir: 0.35, len: 700, spread: 0.3, k: 0.8 }],
      post: (g) => { if (raise > 0.2) [-1, 1].forEach((sd) => { g.beginPath(); g.ellipse(TRAP.x + sd * 22, TRAP.y - 30, 10, 8 * (t % 1.4 > 1.3 ? 0.2 : 1), 0, 0, TAU); g.fillStyle = '#ffe14d'; g.fill(); g.lineWidth = 3.5; g.strokeStyle = '#e8261a'; g.stroke(); }); },
    });
    if (lt < 1.6) RM.label(ctx, 'GRRRR...', 760, 640 + Math.sin(t * 30) * 6, 82, -0.05, back(seg(lt, 0.05, 0.25)), '#ff6b5b');
  });

  // S9 the reveal: a tiny KITTEN. "Meow." (19.6–21.2)
  shot(19.6, 21.2, (ctx, lt, t) => {
    const R = hp(-0.32, 0.72, 'rudy');
    const meow = t >= 19.7 && t < 20.15;
    const rudy = {
      kind: 'rudy', x: R.x, y: R.y, s: R.s, expr: t < 20.1 ? 'shock' : 'confused', look: [0.9, 0.6], blink: RM.blinkAt(t, 1),
      armR: [1.4, 2.4], armL: [1.0, 1.9], holdL: (g) => RM.flashlight(g),
    };
    const hop = back(seg(t, 19.6, 19.8));
    scene(ctx, t, {
      set: 'hall', mode: 'night', hatch: 1, cam: camLerp({ x: 600, y: 1360, z: 1.8 }, { x: 620, y: 1380, z: 2.0 }, ease(lt / 1.6)),
      body: (g) => {
        g.save(); g.translate(TRAP.x + 250, TRAP.y); g.rotate(0.5); RM.boxTrap(g, 0, 0, TRAP.s * 0.95, 1); g.restore();
        for (let i = 0; i < 6; i++) { const r = RM.rng(i + 7); RM.cookie(g, TRAP.x - 60 + r() * 120, TRAP.y - 6 + r() * 10, 6 + r() * 4); }
        RM.kitten(g, TRAP.x, TRAP.y + (1 - hop) * 30, 0.95 * (0.7 + 0.3 * hop), { t, expr: meow ? 'meow' : 'normal', look: [-0.6, -0.4] });
        drawChar(g, rudy, t);
      },
      dark: 0.62, lights: (c) => { const [x, y] = w2s(c, TRAP.x, TRAP.y - 120); return [headLight(rudy, 2.0), { x, y, r: 420, k: 0.95 }]; },
    });
    if (meow) RM.label(ctx, 'meow.', 760, 760, 90, 0.1, back(seg(t, 19.7, 19.85)), '#ffd1e0');
    if (t > 19.75 && t < 20.6) for (let i = 0; i < 3; i++) {
      const k = (t - 19.75) * 1.2 + i * 0.2;
      ctx.save(); ctx.translate(560 + i * 60 + Math.sin(k * 6) * 20, 1050 - k * 300); ctx.scale(2.4, 2.4);
      ctx.beginPath(); ctx.moveTo(0, 8); ctx.bezierCurveTo(-16, -4, -8, -16, 0, -8); ctx.bezierCurveTo(8, -16, 16, -4, 0, 8); RM.blob(ctx, '#ff6fa8', 3); ctx.restore();
    }
  });

  // S10 Mia steps out of the dark with a cat bowl: "Her name is Cookie." (21.2–23.3)
  shot(21.2, 23.3, (ctx, lt, t) => {
    const M = hp(0.5, 0.78, 'mia');
    const walk = seg(t, 21.2, 21.6);
    const R = hp(-0.32, 0.72, 'rudy');
    const w = RM.walk(walk * 5, walk < 1 ? 0.35 : 0);
    const mia = Object.assign({}, walk < 1 ? w : {}, {
      kind: 'mia', x: lerp(M.x + 140, M.x, walk), y: M.y, s: M.s, face: -1, expr: 'smug', look: [0.6, 0.3], blink: RM.blinkAt(t, 2),
      armR: [1.2, 1.7], holdR: (g) => { g.save(); g.translate(16, 0); RM.catBowl(g, 0, 0, 0.9); g.restore(); }, armL: ARMS.down.L,
    });
    const rudy = { kind: 'rudy', x: R.x, y: R.y, s: R.s, expr: 'shock', look: [1, -0.2], blink: 0, armR: [1.4, 2.4], armL: [1.0, 1.9], holdL: (g) => RM.flashlight(g) };
    scene(ctx, t, {
      set: 'hall', mode: 'night', hatch: 1, cam: camLerp({ x: 700, y: 1330, z: 1.45 }, { x: 720, y: 1320, z: 1.6 }, ease(lt / 2.1)),
      body: (g) => {
        g.save(); g.translate(TRAP.x + 250, TRAP.y); g.rotate(0.5); RM.boxTrap(g, 0, 0, TRAP.s * 0.95, 1); g.restore();
        RM.kitten(g, TRAP.x, TRAP.y, 0.95, { t, expr: t > 22.3 ? 'happy' : 'normal', look: [1, -0.4], face: 1, tail: 0.2 });
        drawChar(g, rudy, t);
        drawChar(g, mia, t);
      },
      dark: 0.6, lights: (c) => { const [x, y] = w2s(c, TRAP.x, TRAP.y - 120); return [headLight(rudy, 2.0), headLight(mia, 2.4, 0.9), { x, y, r: 380, k: 0.9 }]; },
    });
  });

  // S11 CLICK — lights on — Mom: "RUDYYYY!" (23.3–25.3)
  shot(23.3, 25.3, (ctx, lt, t) => {
    const M = hp(0.15, 1.2, 'mom');
    const mom = {
      kind: 'mom', x: M.x, y: M.y, s: M.s, expr: 'angry', blink: 0, look: [-0.5, 0.4],
      armL: [-0.55, -0.15], armR: [0.55, 0.15], sq: lt < 0.3 ? -Math.sin((lt / 0.3) * Math.PI) * 0.07 : 0,
      headDY: lt < 0.3 ? -Math.sin((lt / 0.3) * Math.PI) * 30 : 0, shake: 2.5,
    };
    scene(ctx, t, {
      set: 'hall', mode: 'lit', hatch: 1, cam: camLerp({ x: M.x, y: 1000, z: 1.9 }, { x: M.x, y: 990, z: 2.1 }, easeOut(lt / 2)), shake: 7 * (1 - clamp(lt / 1.2)) + 2,
      body: (g) => drawChar(g, mom, t),
    });
    if (lt < 0.12) { ctx.fillStyle = `rgba(255,250,220,${0.7 * (1 - lt / 0.12)})`; ctx.fillRect(0, 0, 1080, 1920); }
    RM.burst(ctx, 830, 520, 150 * back(clamp((lt - 0.1) / 0.3)), 0.2, '!!', '#ff5b3a', '#ffe14d');
  });

  const litStage = (t, o) => {
    const M = hp(0.12, 1.02, 'mom'), I = hp(0.48, 0.78, 'mia'), R = hp(-0.4, 0.74, 'rudy');
    return { M, I, R };
  };

  // S12 Mia holds up the kitten with puppy eyes → Mom melts (25.3–27.5)
  shot(25.3, 27.5, (ctx, lt, t) => {
    const { M, I, R } = litStage(t);
    const melt = t >= 25.85;
    const mom = {
      kind: 'mom', x: M.x, y: M.y, s: M.s, expr: melt ? 'melt' : 'stern', armL: melt ? ARMS.cheeks.L : ARMS.hips.L, armR: melt ? ARMS.cheeks.R : ARMS.hips.R,
      blink: RM.blinkAt(t, 3), bob: melt ? Math.sin(t * 10) * 4 : 0, look: [0.6, 0.4], face: 1,
    };
    const mia = {
      kind: 'mia', x: I.x, y: I.y, s: I.s, face: -1, expr: 'innocent', look: [0.3, -0.6], blink: 0,
      armR: [1.75, 2.15], armL: [1.5, 2.0], holdR: (g) => { g.save(); g.translate(0, -30); RM.kitten(g, 0, 60, 0.62, { t, expr: 'happy', noShadow: true }); g.restore(); },
      sq: lt < 0.2 ? Math.sin((lt / 0.2) * Math.PI) * 0.06 : 0,
    };
    const rudy = { kind: 'rudy', x: R.x, y: R.y, s: R.s, expr: 'shock', look: [1, -0.2], blink: RM.blinkAt(t, 1), armL: ARMS.down.L, armR: ARMS.down.R };
    scene(ctx, t, {
      set: 'hall', mode: 'lit', hatch: 1, cam: camLerp({ x: 700, y: 1170, z: 1.3 }, { x: 710, y: 1160, z: 1.42 }, ease(lt / 2.2)),
      body: (g) => {
        g.save(); g.translate(TRAP.x + 250, TRAP.y); g.rotate(0.5); RM.boxTrap(g, 0, 0, TRAP.s * 0.95, 1); g.restore();
        drawChar(g, mom, t); drawChar(g, rudy, t); drawChar(g, mia, t);
        if (melt) for (let i = 0; i < 4; i++) {
          const k = (t - 25.85) * 0.9 + i * 0.25;
          g.save(); g.translate(M.x + Math.sin(k * 6 + i) * 40, M.y - 560 - k * 300); g.scale(2.2, 2.2);
          g.beginPath(); g.moveTo(0, 8); g.bezierCurveTo(-16, -4, -8, -16, 0, -8); g.bezierCurveTo(8, -16, 16, -4, 0, 8); RM.blob(g, '#ff6fa8', 3); g.restore();
        }
      },
    });
  });

  // S13 Mom turns to Rudy: "And YOU clean the litter box." → Rudy cries (27.5–29.7)
  shot(27.5, 29.7, (ctx, lt, t) => {
    const { M, I, R } = litStage(t);
    const cry = t >= 28.75;
    const mom = { kind: 'mom', x: M.x, y: M.y, s: M.s, face: -1, expr: 'stern', armL: ARMS.hips.L, armR: [1.5, 1.6 + Math.sin(t * 14) * 0.15], blink: RM.blinkAt(t, 3), look: [0.7, 0.5] };
    const rudy = {
      kind: 'rudy', x: R.x, y: R.y, s: R.s, expr: cry ? 'cry' : 'shock', look: [0.8, -0.4], blink: 0,
      armL: cry ? ARMS.head.L : ARMS.down.L, armR: cry ? ARMS.head.R : ARMS.down.R, sq: cry && t < 28.95 ? 0.06 : 0,
    };
    const mia = { kind: 'mia', x: I.x, y: I.y, s: I.s, face: -1, expr: 'smug', look: [1, 0], blink: RM.blinkAt(t, 2), armR: [0.9, 2.3], armL: [-0.9, -2.3], holdR: (g) => { g.save(); g.translate(-20, 30); RM.kitten(g, 0, 60, 0.7, { t, expr: 'happy', noShadow: true }); g.restore(); } };
    scene(ctx, t, {
      set: 'hall', mode: 'lit', hatch: 1, cam: camLerp({ x: 520, y: 1160, z: 1.45 }, { x: 500, y: 1170, z: 1.6 }, ease(lt / 2.2)),
      body: (g) => { drawChar(g, mom, t); drawChar(g, mia, t); drawChar(g, rudy, t); },
    });
    if (cry) RM.burst(ctx, 280, 560, 110 * back(seg(t, 28.75, 28.95)), -0.2, 'NO!', '#7fe0ff', '#3fa0e0');
  });

  // S14 Mia close-up with Cookie: "Too easy." + wink + sting (29.7–31.3)
  shot(29.7, 31.3, (ctx, lt, t) => {
    const { I } = litStage(t);
    const wink = t >= 30.55;
    const mia = {
      kind: 'mia', x: I.x, y: I.y, s: I.s, face: -1, expr: wink ? 'wink' : 'smug', look: [-0.8, 0], blink: 0, headTilt: wink ? 0.12 : 0.04,
      armR: [0.9, 2.3], armL: [-0.9, -2.3], holdR: (g) => { g.save(); g.translate(-20, 30); RM.kitten(g, 0, 60, 0.7, { t, expr: wink ? 'happy' : 'normal', look: [-1, -0.5], noShadow: true }); g.restore(); },
    };
    scene(ctx, t, {
      set: 'hall', mode: 'lit', hatch: 1, cam: camLerp({ x: I.x - 20, y: 1250, z: 2.3 }, { x: I.x - 20, y: 1240, z: 2.55 }, ease(lt / 1.6)), whip: lt / 0.2,
      body: (g) => drawChar(g, mia, t),
    });
    if (lt < 0.2) { ctx.save(); ctx.globalAlpha = 1 - lt / 0.2; for (let i = 0; i < 30; i++) { const r = RM.rng(i); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(0, r() * 1920, 1080, 4 + r() * 10); } ctx.restore(); }
    if (wink) {
      RM.star(ctx, 300, 640, 50 * back(seg(t, 30.55, 30.85)), '#fff7a8', 4, t * 2);
      RM.star(ctx, 230, 760, 28 * back(seg(t, 30.65, 30.95)), '#fff7a8', 4, -t * 2);
    }
  });

  // S15 scoreboard: MIA 2 – RUDY 0 (31.3–33.4)
  shot(31.3, 33.4, (ctx, lt, t) => {
    const bg = ctx.createLinearGradient(0, 0, 0, 1920);
    bg.addColorStop(0, '#2b1857'); bg.addColorStop(1, '#5a2a8e');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 1080, 1920);
    RM.speedLines(ctx, 540, 900, 0.35, 11, 'rgba(255,255,255,0.25)');
    const k = back(clamp(lt / 0.35));
    ctx.save(); ctx.translate(540, 900); ctx.scale(k, k);
    RM.rect(ctx, -470, -380, 940, 760, '#8a5a2b', 10, 30);
    RM.rect(ctx, -430, -340, 860, 680, '#2f5d46', 8, 18);
    ctx.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < 6; i++) ctx.fillRect(-420, -300 + i * 110, 840, 30);
    ctx.save(); ctx.translate(-220, -60); ctx.scale(1.15, 1.15);
    drawChar(ctx, { kind: 'mia', x: 0, y: 260, s: 1, expr: lt > 1.0 ? 'wink' : 'smug', noLegs: true, noShadow: true, bob: Math.sin(t * 5) * 4, talk: 0 }, t);
    ctx.restore();
    // Cookie the kitten peeks next to Mia
    RM.kitten(ctx, -70, 110, 0.55, { t, expr: 'happy', noShadow: true });
    ctx.save(); ctx.translate(220, -60); ctx.scale(1.05, 1.05);
    drawChar(ctx, { kind: 'rudy', x: 0, y: 330, s: 1, expr: 'cry', noLegs: true, noShadow: true, talk: 0 }, t);
    ctx.restore();
    const ck = back(clamp((lt - 0.5) / 0.35));
    ctx.save(); ctx.translate(-220, -300 - (1 - ck) * 200); ctx.scale(ck, ck);
    RM.poly(ctx, [[-60, 30], [-70, -30], [-30, 0], [0, -46], [30, 0], [70, -30], [60, 30]]); RM.blob(ctx, '#ffd23f', 7);
    ctx.restore();
    ctx.font = '900 210px Montserrat'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 22; ctx.strokeStyle = INK;
    const flip = seg(lt, 0.55, 0.75);
    const pop = 1 + 0.25 * Math.max(0, 1 - Math.abs(lt - 0.8) * 5);
    ctx.save(); ctx.translate(-220, 230); ctx.scale(pop, pop * (flip < 0.5 ? 1 - flip * 2 : flip * 2 - 1));
    const n = flip < 0.5 ? '1' : '2';
    ctx.strokeText(n, 0, 0); ctx.fillStyle = '#ffe14d'; ctx.fillText(n, 0, 0); ctx.restore();
    ctx.strokeText('0', 220, 230); ctx.fillStyle = '#fff'; ctx.fillText('0', 220, 230);
    ctx.strokeText('–', 0, 220); ctx.fillText('–', 0, 220);
    ctx.restore();
    const r = RM.rng(77);
    for (let i = 0; i < 60; i++) {
      const x = r() * 1080, sp = 300 + r() * 400, y = -50 + ((lt * sp + r() * 1920) % 2000);
      ctx.save(); ctx.translate(x + Math.sin(lt * 3 + i) * 30, y); ctx.rotate(lt * 4 + i);
      ctx.fillStyle = ['#ffe14d', '#ff5b8a', '#4dd0ff', '#7be37b', '#ff9f1c'][i % 5]; ctx.fillRect(-9, -5, 18, 10); ctx.restore();
    }
  });

  // S16 teaser: next door's attic light... and the silhouette WAVES at them (33.4–35.0)
  shot(33.4, 35.0, (ctx, lt, t) => {
    const k = ease(clamp(lt / 1.6));
    const sky = ctx.createLinearGradient(0, 0, 0, 1920);
    sky.addColorStop(0, '#060a24'); sky.addColorStop(1, '#25306a');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 1080, 1920);
    ctx.save(); ctx.translate(540, 900); const z = 1.1 + k * 0.3; ctx.scale(z, z); ctx.translate(-540, -900);
    const r = RM.rng(5);
    for (let i = 0; i < 80; i++) { ctx.fillStyle = `rgba(255,255,230,${0.3 + r() * 0.7})`; ctx.fillRect(r() * 1080, r() * 800, 3, 3); }
    ctx.beginPath(); ctx.arc(860, 260, 80, 0, TAU); ctx.fillStyle = '#fff6c9'; ctx.fill();
    RM.rect(ctx, 190, 900, 700, 1100, '#3a3360', 8);
    RM.poly(ctx, [[140, 900], [540, 480], [940, 900]]); RM.blob(ctx, '#4a2632', 8);
    const on = lt > 0.15 ? 0.8 + 0.2 * Math.sin(t * 40) * Math.sin(t * 11) : 0;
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
      ctx.fillStyle = '#fff'; ctx.fillRect(wx + 56, wy + 78, 9, 5); ctx.fillRect(wx + 76, wy + 78, 9, 5);
      // the wave
      const wa = lt > 0.6 ? Math.sin((lt - 0.6) * 14) * 0.5 : 0;
      ctx.save(); ctx.translate(wx + 104, wy + 112); ctx.rotate(-2.4 + wa);
      ctx.fillStyle = '#1a1020'; ctx.fillRect(-6, 0, 12, 40); ctx.beginPath(); ctx.arc(0, 44, 10, 0, TAU); ctx.fill(); ctx.restore();
    }
    RM.line(ctx, wx + 70, wy, wx + 70, wy + 140, 6); RM.line(ctx, wx, wy + 70, wx + 140, wy + 70, 6);
    RM.rect(ctx, 270, 1100, 160, 190, '#141a35', 7); RM.rect(ctx, 650, 1100, 160, 190, '#141a35', 7);
    RM.rect(ctx, 470, 1500, 140, 300, '#2a1f3a', 7);
    ctx.restore();
    const pk = back(clamp((lt - 0.3) / 0.35));
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 1080, 1920); ctx.clip();
    drawChar(ctx, { kind: 'rudy', x: 330, y: 1920 + 420 - pk * 330, s: 1.25, expr: 'scared', look: [0.3, -1], noLegs: true, noShadow: true, talk: 0 }, t);
    drawChar(ctx, { kind: 'mia', x: 760, y: 1920 + 340 - pk * 300, s: 1.25, expr: 'confused', look: [-0.3, -1], noLegs: true, noShadow: true, talk: 0 }, t);
    ctx.restore();
    if (lt > 1.4) { ctx.fillStyle = `rgba(0,0,0,${seg(lt, 1.4, 1.6)})`; ctx.fillRect(0, 0, 1080, 1920); }
  });

  RM.shots = shots;

  // ---------- on-screen text ----------
  function label(ctx, text, x, y, size, rot, k, fill = '#fff', stroke = INK) {
    if (k <= 0) return;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(k, k);
    ctx.font = `700 ${size}px Poppins`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.22; ctx.strokeStyle = stroke; ctx.strokeText(text, 0, 0);
    ctx.fillStyle = fill; ctx.fillText(text, 0, 0);
    ctx.restore();
  }
  RM.label = label;

  // caption height per moment, chosen so words never sit on a face
  function capY(t) {
    if (t < 2.4) return 1560;
    if (t < 4.4) return 1640;
    if (t < 10.8) return 1560;
    if (t < 12.8) return 1700;
    if (t < 19.6) return 1640;
    if (t < 23.3) return 1700;
    if (t < 25.3) return 1600;
    if (t < 31.3) return 1720;
    return 1600;
  }

  function overlays(ctx, t, T) {
    // the hook label
    if (t < 2.4) {
      const k = t < 0.05 ? 1 : back(clamp(0.6 + t * 3));
      ctx.save(); ctx.translate(540, 250); ctx.rotate(-0.05); ctx.scale(k, k);
      RM.rect(ctx, -250, -80, 500, 160, '#d7263d', 10, 22);
      ctx.restore();
      label(ctx, '3:00 AM', 540, 256, 112, -0.05, k, '#fff');
    }
    // PLAN #2 stamp on "Relax. I've got a plan."
    if (t >= 9.3 && t < 10.8) {
      const k = back(seg(t, 9.3, 9.55));
      ctx.save(); ctx.translate(540, 300); ctx.rotate(-0.08); ctx.scale(k, k);
      RM.rect(ctx, -270, -85, 540, 170, '#ff4b3a', 10, 22);
      ctx.restore();
      label(ctx, 'PLAN #2', 540, 306, 118, -0.08, k, '#ffe14d');
    }
    // A/B question on the scoreboard
    if (t >= 31.75 && t < 33.4) {
      const k = (i) => back(seg(t, 31.75 + i * 0.1, 32.0 + i * 0.1));
      label(ctx, 'WOULD YOU...', 540, 150, 76, 0, k(0));
      label(ctx, 'A) KEEP THE KITTEN', 540, 255, 66, 0, k(1), '#ffe14d');
      label(ctx, 'B) TELL MOM', 540, 345, 66, 0, k(2), '#7fe0ff');
      label(ctx, 'COMMENT A OR B', 540, 1390, 70, 0, k(3));
      const bk = k(3);
      if (bk > 0) { ctx.save(); ctx.translate(540, 1470 + Math.sin(t * 8) * 8); ctx.scale(bk, bk); RM.poly(ctx, [[-34, -20], [34, -20], [0, 26]]); RM.blob(ctx, '#ffe14d', 7); ctx.restore(); }
    }
    // teaser title
    if (t >= 33.4) {
      label(ctx, 'TOMORROW:', 540, 170, 70, -0.04, back(seg(t, 33.45, 33.7)), '#ffe14d');
      label(ctx, 'SOMEONE IS WATCHING...', 540, 265, 68, -0.04, back(seg(t, 33.6, 33.85)));
    }
    // captions: one big word at a time
    const C = RM.CAPTIONS || [];
    for (let i = 0; i < C.length; i++) {
      const c = C[i];
      const next = C[i + 1];
      const end = next && next.t0 - c.t1 < 0.25 ? next.t0 : c.t1 + 0.12;
      if (T >= c.t0 && T < end) {
        const w = c.w.toUpperCase();
        ctx.font = '700 132px Poppins';
        const width = ctx.measureText(w).width;
        const size = width > 940 ? (132 * 940) / width : 132;
        const pop = 1 + 0.18 * (1 - easeOut(seg(T, c.t0, c.t0 + 0.09)));
        const shout = /[A-Z]{3,}/.test(c.w) || c.w.endsWith('!');
        label(ctx, w, 540, capY(t), size, 0, pop, shout ? '#ffe14d' : '#fff');
        break;
      }
    }
  }

  // output time T (voice timeline) -> authored animation time t (shots are stretched to fit the voices)
  RM.toAuthored = function (T) {
    const W = RM.WARP;
    if (!W) return T;
    const n = W.new, o = W.old;
    if (T <= 0) return 0;
    for (let i = 0; i < n.length - 1; i++) if (T < n[i + 1]) return o[i] + ((T - n[i]) / (n[i + 1] - n[i])) * (o[i + 1] - o[i]);
    return o[o.length - 1];
  };
  if (RM.DURATION_OUT) RM.DURATION = RM.DURATION_OUT;

  RM.render = function (ctx, T) {
    RM._T = T;
    const t = RM.toAuthored(T);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 1080, 1920);
    let s = shots[shots.length - 1];
    for (const sh of shots) if (t >= sh.t0 && t < sh.t1) { s = sh; break; }
    ctx.save();
    s.fn(ctx, t - s.t0, t);
    ctx.restore();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const v = ctx.createRadialGradient(540, 960, 600, 540, 960, 1200);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.32)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, 1080, 1920);
    overlays(ctx, t, T);
  };
})();
