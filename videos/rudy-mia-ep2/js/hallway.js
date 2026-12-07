/* Rudy & Mia — upstairs hallway with the attic hatch (one-point perspective) + ep2 props.
 * World 1300 x 1920. Eye height 1, ceiling height 2, corridor half-width 0.95, back wall z = 1.5.
 * Screen point of a world point: x = 650 + X*430/z, y = 1000 + (1-h)*430/z.
 * Floor at depth z sits at y = 1000 + 430/z, so a character standing at floor y has scale 1.2*(y-1000)/430.
 */
(function () {
  const RM = window.RM;
  const INK = RM.INK, TAU = Math.PI * 2;
  const { poly, line, rect, blob } = RM;
  const W = 1300, H = 1920, VX = 650, VY = 1000, F = 430;
  const P3 = (RM.H_P3 = (X, h, z) => [VX + (X * F) / z, VY + ((1 - h) * F) / z]);
  RM.H_SCALE = (y) => (1.2 * (y - VY)) / F;
  const HW = 0.95, CH = 2, ZB = 1.5, ZN = 0.28;
  // hatch rectangle on the ceiling (X from -0.45 to 0.45, z from 0.62 to 0.85)
  const HATCH = (RM.HATCH = { x0: -0.45, x1: 0.45, z0: 0.62, z1: 0.85 });

  function q(ctx, pts) { poly(ctx, pts.map((p) => P3(p[0], p[1], p[2]))); }

  function hallway(mode) {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.lineJoin = 'round';
    const night = mode !== 'day';

    // ---- ceiling ----
    q(ctx, [[-HW, CH, ZN], [HW, CH, ZN], [HW, CH, ZB], [-HW, CH, ZB]]);
    ctx.fillStyle = '#efe7d6'; ctx.fill();
    // ceiling boards (lines toward VP)
    for (let X = -0.75; X <= 0.75; X += 0.3) { const a = P3(X, CH, ZN), b = P3(X, CH, ZB); line(ctx, a[0], a[1], b[0], b[1], 1.5, 'rgba(120,100,70,0.18)'); }

    // ---- side walls ----
    [[-1, '#cfe3e0', '#b8d3cf'], [1, '#c6ddda', '#b1cbc7']].forEach(([sd, c1, c2]) => {
      const X = sd * HW;
      q(ctx, [[X, 0, ZN], [X, CH, ZN], [X, CH, ZB], [X, 0, ZB]]);
      const a = P3(X, 1, ZN), b = P3(X, 1, ZB);
      const g = ctx.createLinearGradient(a[0], 0, b[0], 0);
      g.addColorStop(0, c2); g.addColorStop(1, c1);
      ctx.fillStyle = g; ctx.fill();
      // wainscot (lower panel) + chair rail
      q(ctx, [[X, 0, ZN], [X, 0.75, ZN], [X, 0.75, ZB], [X, 0, ZB]]);
      ctx.fillStyle = sd < 0 ? '#f3ece0' : '#ece4d6'; ctx.fill();
      for (let z = 0.34; z < ZB; z *= 1.22) { const p0 = P3(X, 0.05, z), p1 = P3(X, 0.7, z); line(ctx, p0[0], p0[1], p1[0], p1[1], 2, 'rgba(90,70,50,0.25)'); }
      const r0 = P3(X, 0.75, ZN), r1 = P3(X, 0.75, ZB); line(ctx, r0[0], r0[1], r1[0], r1[1], 5);
      // wallpaper dots
      ctx.fillStyle = 'rgba(70,120,115,0.22)';
      for (let z = 0.32; z < ZB; z *= 1.12) for (let h = 0.95; h < 1.95; h += 0.22) { const p = P3(X, h + ((Math.round(z * 40) % 2) * 0.11), z); ctx.beginPath(); ctx.arc(p[0], p[1], 5 * 0.5 / z, 0, TAU); ctx.fill(); }
    });

    // ---- back wall with window ----
    q(ctx, [[-HW, 0, ZB], [HW, 0, ZB], [HW, CH, ZB], [-HW, CH, ZB]]);
    ctx.fillStyle = '#d8e9e6'; ctx.fill();
    const bw0 = P3(-HW, 0, ZB), bw1 = P3(HW, CH, ZB);
    ctx.fillStyle = '#f3ece0'; ctx.fillRect(bw0[0], P3(0, 0.75, ZB)[1], bw1[0] - bw0[0], bw0[1] - P3(0, 0.75, ZB)[1]);
    line(ctx, bw0[0], P3(0, 0.75, ZB)[1], bw1[0], P3(0, 0.75, ZB)[1], 4);
    // window
    const wa = P3(-0.38, 1.75, ZB), wb = P3(0.38, 0.95, ZB);
    const ww = wb[0] - wa[0], wh = wb[1] - wa[1];
    ctx.save(); ctx.beginPath(); ctx.rect(wa[0], wa[1], ww, wh); ctx.clip();
    const sky = ctx.createLinearGradient(0, wa[1], 0, wb[1]);
    if (night) { sky.addColorStop(0, '#0b1438'); sky.addColorStop(1, '#2a3570'); } else { sky.addColorStop(0, '#6cc3ff'); sky.addColorStop(1, '#cfeeff'); }
    ctx.fillStyle = sky; ctx.fillRect(wa[0], wa[1], ww, wh);
    if (night) {
      const r = RM.rng(12);
      for (let i = 0; i < 18; i++) { ctx.fillStyle = `rgba(255,255,230,${0.4 + r() * 0.6})`; ctx.fillRect(wa[0] + r() * ww, wa[1] + r() * wh * 0.6, 2.5, 2.5); }
      ctx.beginPath(); ctx.arc(wa[0] + ww * 0.7, wa[1] + wh * 0.28, 26, 0, TAU); ctx.fillStyle = '#fff6c9'; ctx.fill();
    } else {
      ctx.fillStyle = '#fff'; [[0.3, 0.3, 18], [0.42, 0.26, 22], [0.54, 0.31, 16]].forEach(([fx, fy, rr]) => { ctx.beginPath(); ctx.arc(wa[0] + ww * fx, wa[1] + wh * fy, rr, 0, TAU); ctx.fill(); });
    }
    // tree branch silhouette
    ctx.strokeStyle = night ? '#101830' : '#4c7a3e'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(wa[0] - 10, wb[1] - 20); ctx.quadraticCurveTo(wa[0] + ww * 0.3, wb[1] - 70, wa[0] + ww * 0.5, wb[1] - 60); ctx.stroke();
    ctx.restore();
    ctx.lineWidth = 12; ctx.strokeStyle = '#fffaf0'; ctx.strokeRect(wa[0], wa[1], ww, wh);
    line(ctx, wa[0] + ww / 2, wa[1], wa[0] + ww / 2, wb[1], 9, '#fffaf0'); line(ctx, wa[0], wa[1] + wh / 2, wb[0], wa[1] + wh / 2, 9, '#fffaf0');
    ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.strokeRect(wa[0] - 6, wa[1] - 6, ww + 12, wh + 12); ctx.strokeRect(wa[0] + 6, wa[1] + 6, ww - 12, wh - 12);
    rect(ctx, wa[0] - 14, wb[1] + 4, ww + 28, 12, '#fffaf0', 4, 3);
    // little side table + lamp under the window
    const ta = P3(-0.3, 0.55, ZB), tb = P3(0.3, 0, ZB);
    rect(ctx, ta[0], ta[1], tb[0] - ta[0], 14, '#b5773f', 4, 3);
    RM.tube(ctx, [[ta[0] + 14, ta[1] + 14], [ta[0] + 14, tb[1]]], 8, '#9a6332', 3); RM.tube(ctx, [[tb[0] - 14, ta[1] + 14], [tb[0] - 14, tb[1]]], 8, '#9a6332', 3);
    const lx = (ta[0] + tb[0]) / 2 + 40;
    rect(ctx, lx - 8, ta[1] - 40, 16, 40, '#7d8a96', 3, 3);
    poly(ctx, [[lx - 30, ta[1] - 40], [lx + 30, ta[1] - 40], [lx + 20, ta[1] - 78], [lx - 20, ta[1] - 78]]); blob(ctx, mode === 'lit' ? '#fff1b0' : '#f2d9a6', 4);
    // potted plant
    rect(ctx, ta[0] + 18, ta[1] - 34, 34, 34, '#d0663b', 3, 4);
    [[-10, -50], [4, -64], [16, -48]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.ellipse(ta[0] + 35 + dx, ta[1] - 34 + dy * 0.6, 8, 16, dx * 0.04, 0, TAU); blob(ctx, '#3f9a4b', 3); });

    // ---- floor (wood boards) ----
    q(ctx, [[-HW, 0, ZB], [HW, 0, ZB], [HW, 0, ZN], [-HW, 0, ZN]]);
    ctx.save(); ctx.clip();
    ctx.fillStyle = '#b97c4a'; ctx.fillRect(0, 1200, W, H);
    for (let X = -HW; X <= HW + 0.01; X += 0.19) { const a = P3(X, 0, ZB), b = P3(X, 0, ZN); line(ctx, a[0], a[1], b[0], b[1], 2.5, 'rgba(70,35,15,0.45)'); }
    const r = RM.rng(4);
    for (let i = 0; i < 30; i++) { const X = -HW + Math.floor(r() * 10) * 0.19, z = 0.3 + r() * 1.2; const a = P3(X, 0, z), b = P3(X + 0.19, 0, z); line(ctx, a[0], a[1], b[0], b[1], 2, 'rgba(70,35,15,0.35)'); }
    const fs = ctx.createLinearGradient(0, 1287, 0, H);
    fs.addColorStop(0, 'rgba(0,0,0,0.18)'); fs.addColorStop(0.4, 'rgba(255,230,190,0.12)'); fs.addColorStop(1, 'rgba(0,0,0,0.1)');
    ctx.fillStyle = fs; ctx.fillRect(0, 1200, W, H);
    ctx.restore();
    // runner rug
    q(ctx, [[-0.42, 0, 1.4], [0.42, 0, 1.4], [0.42, 0, ZN], [-0.42, 0, ZN]]); blob(ctx, '#a8323e', 4);
    q(ctx, [[-0.34, 0, 1.36], [0.34, 0, 1.36], [0.34, 0, ZN], [-0.34, 0, ZN]]); ctx.lineWidth = 3; ctx.strokeStyle = '#f2c14e'; ctx.stroke();
    for (let z = 0.36; z < 1.36; z *= 1.25) { const p = P3(0, 0, z); ctx.beginPath(); ctx.ellipse(p[0], p[1], 40 / z * 0.5, 9 / z * 0.5, 0, 0, TAU); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(242,193,78,0.7)'; ctx.stroke(); }

    // ---- outlines of the box ----
    [[-HW, 0, ZB], [HW, 0, ZB]].forEach(([X]) => { const a = P3(X, 0, ZB), b = P3(X, 0, ZN); line(ctx, a[0], a[1], b[0], b[1], 5); const c1 = P3(X, CH, ZB), c2 = P3(X, CH, ZN); line(ctx, c1[0], c1[1], c2[0], c2[1], 5); });
    const k0 = P3(-HW, 0, ZB), k1 = P3(HW, CH, ZB);
    ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.strokeRect(k0[0], k1[1], k1[0] - k0[0], k0[1] - k1[1]);
    // baseboards
    [-1, 1].forEach((sd) => { q(ctx, [[sd * HW, 0, ZN], [sd * HW, 0.08, ZN], [sd * HW, 0.08, ZB], [sd * HW, 0, ZB]]); blob(ctx, '#fff8ea', 3); });

    // ---- doors on the side walls ----
    function door(sd, z0, z1, fill, open) {
      const X = sd * HW;
      q(ctx, [[X, 0, z0], [X, 1.55, z0], [X, 1.55, z1], [X, 0, z1]]);
      ctx.fillStyle = open ? '#1d1828' : fill; ctx.fill(); ctx.lineWidth = 12; ctx.strokeStyle = '#fffaf0'; ctx.stroke(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
      if (!open) {
        const zm = (z0 + z1) / 2;
        q(ctx, [[X, 0.85, z0 + 0.03], [X, 1.45, z0 + 0.03], [X, 1.45, z1 - 0.03], [X, 0.85, z1 - 0.03]]); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.stroke();
        q(ctx, [[X, 0.12, z0 + 0.03], [X, 0.7, z0 + 0.03], [X, 0.7, z1 - 0.03], [X, 0.12, z1 - 0.03]]); ctx.stroke();
        const k = P3(X, 0.78, sd < 0 ? z1 - 0.02 : z1 - 0.02); ctx.beginPath(); ctx.arc(k[0] - sd * 6, k[1], 6 / zm * 0.9, 0, TAU); blob(ctx, '#ffd23f', 3);
      }
    }
    door(-1, 0.42, 0.6, '#c47a45', false); // Rudy's room (near, left)
    door(1, 0.86, 1.12, '#8e5fd1', false); // Mia's room (right) — purple door
    // name signs
    const s1 = P3(-HW, 1.3, 0.5); ctx.save(); ctx.translate(s1[0] + 22, s1[1]); ctx.transform(1, 0.45, 0, 1, 0, 0); rect(ctx, -30, -22, 70, 40, '#ffe14d', 4, 6); ctx.restore();
    const s2 = P3(HW, 1.3, 0.99); ctx.save(); ctx.translate(s2[0] - 14, s2[1]); ctx.transform(1, -0.45, 0, 1, 0, 0); rect(ctx, -22, -16, 44, 30, '#ff9fd2', 3, 6); ctx.beginPath(); ctx.moveTo(0, 6); ctx.bezierCurveTo(-9, -1, -5, -9, 0, -4); ctx.bezierCurveTo(5, -9, 9, -1, 0, 6); blob(ctx, '#ff4f8a', 2); ctx.restore();

    // ---- family photos on the walls ----
    function frame(sd, z, h, w, hh, fill) {
      const X = sd * HW;
      q(ctx, [[X, h, z], [X, h + hh, z], [X, h + hh, z + w], [X, h, z + w]]); blob(ctx, '#7a4a2a', 4);
      q(ctx, [[X, h + 0.05, z + 0.02], [X, h + hh - 0.05, z + 0.02], [X, h + hh - 0.05, z + w - 0.02], [X, h + 0.05, z + w - 0.02]]); blob(ctx, fill, 2.5);
    }
    frame(-1, 0.72, 1.05, 0.14, 0.42, '#bfe3ff');
    frame(-1, 0.95, 1.15, 0.1, 0.3, '#ffe2b8');
    frame(1, 0.5, 1.0, 0.16, 0.5, '#d6f2c8');
    frame(1, 1.2, 1.1, 0.12, 0.34, '#ffd0d0');
    // light switch near Rudy's door
    q(ctx, [[-HW, 1.0, 0.64], [-HW, 1.14, 0.64], [-HW, 1.14, 0.68], [-HW, 1.0, 0.68]]); blob(ctx, '#fffaf0', 3);

    // ---- ceiling lamp (far) + hatch frame ----
    const lp = P3(0, CH, 1.25);
    ctx.beginPath(); ctx.ellipse(lp[0], lp[1] + 8, 44, 14, 0, 0, TAU); blob(ctx, mode === 'lit' ? '#fff6b0' : '#f2efe6', 4);
    // hatch recess (frame); the panel itself is drawn live by RM.hatch()
    const h0 = P3(HATCH.x0 - 0.05, CH, HATCH.z0 - 0.04), h1 = P3(HATCH.x1 + 0.05, CH, HATCH.z0 - 0.04), h2 = P3(HATCH.x1 + 0.05, CH, HATCH.z1 + 0.04), h3 = P3(HATCH.x0 - 0.05, CH, HATCH.z1 + 0.04);
    poly(ctx, [h0, h1, h2, h3]); blob(ctx, '#fffaf0', 5);
    // a cord hanging from the hatch
    const hc = P3(0.3, CH, HATCH.z0 + 0.02);
    line(ctx, hc[0], hc[1], hc[0], hc[1] + 70, 3); ctx.beginPath(); ctx.arc(hc[0], hc[1] + 76, 7, 0, TAU); blob(ctx, '#e05050', 3);
    // ceiling cracks (it's an old house)
    line(ctx, 260, 160, 300, 200, 2, 'rgba(60,40,20,0.4)'); line(ctx, 300, 200, 292, 236, 2, 'rgba(60,40,20,0.4)');
    line(ctx, 1010, 230, 1060, 250, 2, 'rgba(60,40,20,0.35)');

    // ---- lighting ----
    if (mode === 'day') {
      ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = 'rgba(255,240,180,0.6)';
      poly(ctx, [wa, [wb[0], wa[1]], [wb[0] + 160, 1900], [wa[0] - 160, 1900]]); ctx.fill(); ctx.restore();
    }
    if (mode === 'lit') {
      const g = ctx.createRadialGradient(lp[0], lp[1] + 40, 20, lp[0], lp[1] + 300, 1100);
      g.addColorStop(0, 'rgba(255,230,150,0.35)'); g.addColorStop(1, 'rgba(255,230,150,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    const vg = ctx.createRadialGradient(650, 1000, 320, 650, 1000, 1250);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(40,20,10,0.28)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.9; ctx.drawImage(RM.grain(), 0, 0, W, H); ctx.globalAlpha = 1;
    return c;
  }
  const cache = {};
  RM.hallway = (mode) => cache[mode] || (cache[mode] = hallway(mode));

  /** The attic hatch panel. open 0..1 (panel swings down on its far hinge), eyes 0..1 glow. */
  RM.hatch = function (ctx, open, eyes, t, look = 0) {
    const { x0, x1, z0, z1 } = HATCH;
    const a = P3(x0, CH, z0), b = P3(x1, CH, z0), c = P3(x1, CH, z1), d = P3(x0, CH, z1);
    // dark opening
    poly(ctx, [a, b, c, d]); ctx.fillStyle = '#07050c'; ctx.fill();
    // a beam and some boxes faintly visible
    if (open > 0.2) {
      ctx.save(); poly(ctx, [a, b, c, d]); ctx.clip();
      ctx.fillStyle = 'rgba(60,45,40,0.5)'; ctx.fillRect(a[0], (a[1] + d[1]) / 2 - 10, b[0] - a[0], 18);
      ctx.restore();
    }
    // glowing eyes
    if (eyes > 0) {
      const cx = (a[0] + b[0] + c[0] + d[0]) / 4 + look * 40, cy = (a[1] + d[1]) / 2 + 6;
      const bl = (t % 3.1) < 0.12 ? 0.15 : 1; // slow creepy blink
      [-1, 1].forEach((sd) => {
        const ex = cx + sd * 34, ey = cy;
        const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, 46);
        g.addColorStop(0, `rgba(255,230,90,${0.55 * eyes})`); g.addColorStop(1, 'rgba(255,230,90,0)');
        ctx.fillStyle = g; ctx.fillRect(ex - 46, ey - 46, 92, 92);
        ctx.save(); ctx.translate(ex, ey); ctx.scale(1, bl);
        ctx.beginPath(); ctx.ellipse(0, 0, 16, 11, sd * -0.25, 0, TAU); ctx.fillStyle = `rgba(255,236,120,${eyes})`; ctx.fill();
        ctx.beginPath(); ctx.ellipse(0, 0, 3.5, 9, 0, 0, TAU); ctx.fillStyle = `rgba(20,10,0,${eyes})`; ctx.fill();
        ctx.restore();
      });
    }
    // panel: hinged on the FAR edge (z1) and swings down, so the dark opening faces the viewer
    const ang = open * 1.35; // radians from closed
    const L = z1 - z0;
    const tip = (X) => P3(X, CH - Math.sin(ang) * L, z1 - Math.cos(ang) * L);
    const pa = P3(x0, CH, z1), pb = P3(x1, CH, z1), pc = tip(x1), pd = tip(x0);
    if (open > 0.02) {
      // rim of the opening catches a little light so it reads as a hole in the ceiling
      poly(ctx, [a, b, c, d]); ctx.lineWidth = 8; ctx.strokeStyle = '#fffaf0'; ctx.stroke(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
      // ladder-less hanging panel + its underside edge
      poly(ctx, [pa, pb, pc, pd]); blob(ctx, '#e3d6bc', 5);
      const ia = P3(x0 + 0.05, CH - Math.sin(ang) * L * 0.1, z1 - Math.cos(ang) * L * 0.1), ib = P3(x1 - 0.05, CH - Math.sin(ang) * L * 0.1, z1 - Math.cos(ang) * L * 0.1);
      const ic = P3(x1 - 0.05, CH - Math.sin(ang) * L * 0.9, z1 - Math.cos(ang) * L * 0.9), id = P3(x0 + 0.05, CH - Math.sin(ang) * L * 0.9, z1 - Math.cos(ang) * L * 0.9);
      poly(ctx, [ia, ib, ic, id]); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(80,60,40,0.4)'; ctx.stroke();
    } else {
      poly(ctx, [a, b, c, d]); blob(ctx, '#ece2cc', 5);
      const ia = P3(x0 + 0.05, CH, z0 + 0.03), ib = P3(x1 - 0.05, CH, z0 + 0.03), ic = P3(x1 - 0.05, CH, z1 - 0.03), id = P3(x0 + 0.05, CH, z1 - 0.03);
      poly(ctx, [ia, ib, ic, id]); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(80,60,40,0.4)'; ctx.stroke();
    }
  };

  // ---------- props ----------
  /** Cookie the kitten (cookie-coloured with chocolate-chip spots). Bottom-centre at (x,y).
   * o: {expr:'normal'|'meow'|'happy', t, look:[x,y], tail, glow (eyes only in the dark)} */
  RM.kitten = function (ctx, x, y, s, o = {}) {
    const t = o.t || 0;
    ctx.save(); ctx.translate(x, y); ctx.scale(s * (o.face || 1), s);
    const fur = '#d99b57', chip = '#6b3d1a';
    if (!o.noShadow) { ctx.fillStyle = 'rgba(20,10,30,0.22)'; ctx.beginPath(); ctx.ellipse(0, 4, 62, 11, 0, 0, TAU); ctx.fill(); }
    // tail
    const tw = Math.sin(t * 4) * 0.25 + (o.tail || 0);
    ctx.save(); ctx.translate(42, -18); ctx.rotate(tw);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(48, -6, 46, -62); ctx.lineCap = 'round';
    ctx.lineWidth = 26; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 15; ctx.strokeStyle = fur; ctx.stroke();
    ctx.restore();
    // body
    ctx.beginPath(); ctx.ellipse(0, -46, 56, 48, 0, 0, TAU); blob(ctx, fur, 6);
    ctx.fillStyle = chip; [[-26, -60], [18, -76], [30, -36], [-8, -28]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.ellipse(dx, dy, 8, 6, 0.3, 0, TAU); ctx.fill(); });
    // belly + paws
    ctx.beginPath(); ctx.ellipse(0, -34, 28, 26, 0, 0, TAU); ctx.fillStyle = '#f6dcb8'; ctx.fill();
    [-18, 18].forEach((dx) => { ctx.beginPath(); ctx.ellipse(dx, -6, 15, 10, 0, 0, TAU); blob(ctx, '#f6dcb8', 4.5); });
    // head
    ctx.save(); ctx.translate(0, -112); ctx.rotate(o.tilt || Math.sin(t * 1.7) * 0.05);
    [-1, 1].forEach((sd) => {
      ctx.beginPath(); ctx.moveTo(sd * 22, -40); ctx.lineTo(sd * 52, -78); ctx.lineTo(sd * 58, -22); ctx.closePath(); blob(ctx, fur, 5.5);
      ctx.beginPath(); ctx.moveTo(sd * 30, -42); ctx.lineTo(sd * 49, -64); ctx.lineTo(sd * 51, -34); ctx.closePath(); ctx.fillStyle = '#ff9fb4'; ctx.fill();
    });
    ctx.beginPath(); ctx.ellipse(0, 0, 66, 56, 0, 0, TAU); blob(ctx, fur, 6);
    ctx.fillStyle = chip; [[-40, -24], [36, -30], [-6, -44]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.ellipse(dx, dy, 7, 5, -0.3, 0, TAU); ctx.fill(); });
    ctx.beginPath(); ctx.ellipse(0, 22, 34, 22, 0, 0, TAU); ctx.fillStyle = '#f6dcb8'; ctx.fill();
    const lk = o.look || [0, 0];
    [-1, 1].forEach((sd) => {
      const ex = sd * 26, ey = -4;
      if (o.expr === 'happy') { ctx.beginPath(); ctx.moveTo(ex - 13, ey + 4); ctx.quadraticCurveTo(ex, ey - 12, ex + 13, ey + 4); ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.stroke(); return; }
      ctx.beginPath(); ctx.ellipse(ex, ey, 17, 20, 0, 0, TAU); blob(ctx, o.glow ? '#ffe66b' : INK, 4);
      if (!o.glow) {
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(ex - 5 + lk[0] * 4, ey - 7 + lk[1] * 4, 6, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(ex + 6 + lk[0] * 4, ey + 6 + lk[1] * 4, 2.5, 0, TAU); ctx.fill();
      } else { ctx.beginPath(); ctx.ellipse(ex, ey, 4, 14, 0, 0, TAU); ctx.fillStyle = INK; ctx.fill(); }
    });
    // nose + mouth
    ctx.beginPath(); ctx.moveTo(-7, 14); ctx.lineTo(7, 14); ctx.lineTo(0, 22); ctx.closePath(); blob(ctx, '#ff7f9c', 3);
    if (o.expr === 'meow') {
      ctx.beginPath(); ctx.ellipse(0, 34, 10, 11, 0, 0, TAU); blob(ctx, '#4a1616', 4);
      ctx.beginPath(); ctx.ellipse(0, 40, 6, 4, 0, 0, TAU); ctx.fillStyle = '#ff7f8c'; ctx.fill();
    } else {
      ctx.beginPath(); ctx.moveTo(-12, 26); ctx.quadraticCurveTo(-6, 32, 0, 24); ctx.quadraticCurveTo(6, 32, 12, 26); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    }
    // whiskers
    [-1, 1].forEach((sd) => { for (let i = -1; i <= 1; i++) line(ctx, sd * 30, 20 + i * 6, sd * 74, 14 + i * 12, 2.5); });
    // blush
    ctx.fillStyle = 'rgba(255,120,140,0.4)'; [-1, 1].forEach((sd) => { ctx.beginPath(); ctx.ellipse(sd * 44, 18, 10, 6, 0, 0, TAU); ctx.fill(); });
    ctx.restore();
    ctx.restore();
  };

  /** Cardboard-box ghost trap. Bottom-centre at (x,y). k: 0 propped up on the stick, 1 dropped. shake: wobble amount. */
  RM.boxTrap = function (ctx, x, y, s, k = 0, o = {}) {
    const t = o.t || 0;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    if (k < 1) {
      // the stick (falls away)
      ctx.save(); ctx.translate(-62, 0); ctx.rotate(-k * 1.3);
      RM.tube(ctx, [[0, 0], [0, -96]], 9, '#b07a44', 4); ctx.restore();
      // string from the stick, out to the left (off toward the hiding spot)
      if (o.string !== false) { ctx.beginPath(); ctx.moveTo(-62, -40 + k * 30); ctx.quadraticCurveTo(-200, 10, o.stringTo != null ? o.stringTo : -900, -30); ctx.lineWidth = 3; ctx.strokeStyle = '#f2f2f2'; ctx.stroke(); }
    }
    const lift = (1 - RM.easeIn(Math.min(1, k))) * 70;
    const tilt = (1 - Math.min(1, k)) * -0.2;
    const sh = o.shake ? Math.sin(t * 38) * 4 * o.shake : 0;
    const hop = o.shake ? Math.abs(Math.sin(t * 19)) * 8 * o.shake : 0;
    ctx.save(); ctx.translate(80 + sh, -hop); ctx.rotate(-tilt + (o.shake ? Math.sin(t * 27) * 0.03 * o.shake : 0)); ctx.translate(-80, -lift * 0.35);
    const raise = o.raise || 0; // Rudy lifting the front edge
    ctx.translate(0, -raise * 60);
    // box body (we see the front face + a sliver of the top)
    poly(ctx, [[-80, -128], [80, -128], [70, -146], [-70, -146]]); blob(ctx, '#d9a86a', 5);
    rect(ctx, -82, -128, 164, 128, '#c8955a', 6, 4);
    line(ctx, -82, -98, 82, -98, 3, 'rgba(90,50,20,0.5)'); // tape
    rect(ctx, -20, -128, 40, 30, '#e8d2a6', 3, 2);
    // marker writing "GHOST TRAP" scribble + arrow
    ctx.save(); ctx.font = '900 22px Montserrat'; ctx.textAlign = 'center'; ctx.fillStyle = '#2b2b2b'; ctx.fillText('GHOST', 0, -54); ctx.fillText('TRAP', 0, -30); ctx.restore();
    ctx.restore();
    ctx.restore();
  };

  RM.catBowl = function (ctx, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.beginPath(); ctx.ellipse(0, -10, 44, 12, 0, 0, TAU); ctx.fillStyle = '#7a4a2a'; ctx.fill();
    ctx.fillStyle = '#a0612f'; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(-30 + i * 7.5, -14 + (i % 3) * 3, 5, 0, TAU); ctx.fill(); }
    poly(ctx, [[-46, -10], [46, -10], [36, 12], [-36, 12]]); blob(ctx, '#ff7fb6', 5);
    ctx.beginPath(); ctx.ellipse(0, -10, 46, 13, 0, 0, Math.PI, true); ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
    // fish-bone sticker
    line(ctx, -14, 0, 14, 0, 3, '#fff'); line(ctx, -6, -4, -6, 4, 2.5, '#fff'); line(ctx, 2, -4, 2, 4, 2.5, '#fff');
    ctx.restore();
  };

  // empty plate with a bitten sandwich crust + crumbs
  RM.plate = function (ctx) {
    ctx.beginPath(); ctx.ellipse(0, 0, 62, 18, 0, 0, TAU); blob(ctx, '#f6f6f0', 5);
    ctx.beginPath(); ctx.ellipse(0, -2, 44, 11, 0, 0, TAU); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.stroke();
    // crust with a big bite
    ctx.save(); ctx.translate(-6, -10);
    const p = new Path2D(); p.moveTo(-26, 4); p.lineTo(22, 4); p.lineTo(-26, -24); p.closePath();
    ctx.fillStyle = '#f0c27a'; ctx.fill(p); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke(p);
    ctx.beginPath(); ctx.arc(4, -6, 9, 0, TAU); ctx.fillStyle = '#f6f6f0'; ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#c98a4b'; [[-30, 4], [20, -2], [30, 6], [10, 8], [-14, 9]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.arc(dx, dy, 3, 0, TAU); ctx.fill(); });
  };

  // ---------- Rudy's bedroom close-up (sitting up in bed, 3 AM) ----------
  RM.bedroom = function (ctx, t, o) {
    // wall
    const g = ctx.createLinearGradient(0, 0, 0, 1920);
    g.addColorStop(0, '#2b3a6b'); g.addColorStop(1, '#3b4c84');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1080, 1920);
    ctx.fillStyle = 'rgba(255,255,255,0.05)'; for (let x = 0; x < 1080; x += 60) ctx.fillRect(x, 0, 22, 1920);
    // ceiling strip with dust falling
    ctx.fillStyle = '#25305a'; ctx.fillRect(0, 0, 1080, 170); line(ctx, 0, 170, 1080, 170, 6);
    // poster: rocket
    ctx.save(); ctx.translate(820, 520); ctx.rotate(0.05);
    rect(ctx, -130, -170, 260, 340, '#ffcf5a', 6, 6);
    ctx.beginPath(); ctx.moveTo(0, -120); ctx.quadraticCurveTo(50, -40, 34, 60); ctx.lineTo(-34, 60); ctx.quadraticCurveTo(-50, -40, 0, -120); blob(ctx, '#fff', 5);
    ctx.beginPath(); ctx.arc(0, -30, 18, 0, TAU); blob(ctx, '#4dd0ff', 4);
    poly(ctx, [[-34, 30], [-64, 90], [-30, 60]]); blob(ctx, '#e04a3a', 4); poly(ctx, [[34, 30], [64, 90], [30, 60]]); blob(ctx, '#e04a3a', 4);
    poly(ctx, [[-20, 62], [0, 120 + Math.sin(t * 30) * 8], [20, 62]]); blob(ctx, '#ff9f1c', 4);
    ctx.restore();
    // window with moon at left
    rect(ctx, 60, 330, 260, 340, '#0b1438', 8);
    ctx.beginPath(); ctx.arc(230, 420, 38, 0, TAU); ctx.fillStyle = '#fff6c9'; ctx.fill();
    line(ctx, 190, 330, 190, 670, 8, '#fffaf0'); line(ctx, 60, 500, 320, 500, 8, '#fffaf0');
    // headboard
    rect(ctx, 150, 980, 780, 300, '#8a5a2b', 8, 40);
    rect(ctx, 190, 1020, 700, 220, '#a06a36', 5, 26);
    // nightstand + digital clock 3:00
    rect(ctx, 860, 1250, 220, 300, '#9a6332', 7, 10);
    rect(ctx, 880, 1170, 170, 90, '#222', 6, 12);
    ctx.save(); ctx.font = '900 62px Montserrat'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const blink = Math.floor(t * 2) % 2 ? 1 : 0.35;
    ctx.fillStyle = `rgba(255,60,60,${blink})`; ctx.shadowColor = '#ff3030'; ctx.shadowBlur = 18; ctx.fillText('3:00', 965, 1218); ctx.restore();
    // pillow
    ctx.beginPath(); ctx.ellipse(540, 1150, 330, 95, 0, 0, TAU); blob(ctx, '#f4f4f8', 6);
  };
  // blanket drawn over the sitting character
  RM.blanket = function (ctx, t) {
    ctx.beginPath();
    ctx.moveTo(-20, 1920); ctx.lineTo(-20, 1590);
    ctx.quadraticCurveTo(200, 1530 + Math.sin(t * 3) * 6, 400, 1560);
    ctx.quadraticCurveTo(540, 1520, 700, 1560);
    ctx.quadraticCurveTo(900, 1540, 1100, 1590); ctx.lineTo(1100, 1920); ctx.closePath();
    blob(ctx, '#3fa0e0', 8);
    ctx.save(); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; for (let i = 0; i < 8; i++) ctx.fillRect(-20 + i * 150, 1400, 60, 600);
    ctx.restore();
  };
})();
