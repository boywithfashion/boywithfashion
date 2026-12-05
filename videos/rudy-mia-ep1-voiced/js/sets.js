/* Rudy & Mia — illustrated kitchen set (one-point perspective) + props.
 * World is 1300 x 1920. Vanishing point (650, 820). Back wall z=1, floor line y=1250.
 */
(function () {
  const RM = window.RM;
  const INK = RM.INK, TAU = Math.PI * 2;
  const blob = RM.blob;
  const W = (RM.WORLD_W = 1300), H = (RM.WORLD_H = 1920);
  const VP = (RM.VP = [650, 820]);
  const proj = (u, z) => [VP[0] + (u * 430) / z, VP[1] + 430 / z];

  function poly(ctx, pts) {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath();
  }
  function line(ctx, x1, y1, x2, y2, w = 4, col = INK) {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    ctx.lineWidth = w; ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.stroke();
  }
  function rect(ctx, x, y, w, h, fill, lw = 5, r = 0) {
    ctx.beginPath(); r ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); blob(ctx, fill, lw);
  }
  RM.poly = poly; RM.line = line; RM.rect = rect;

  // painted grain texture (cached)
  let grain;
  RM.grain = function () {
    if (grain) return grain;
    grain = document.createElement('canvas');
    grain.width = 540; grain.height = 960;
    const g = grain.getContext('2d');
    const r = RM.rng(7);
    for (let i = 0; i < 26000; i++) {
      const v = r() < 0.5 ? 0 : 255;
      g.fillStyle = `rgba(${v},${v},${v},${0.05 + r() * 0.06})`;
      g.fillRect(r() * 540, r() * 960, 1 + r() * 2, 1 + r() * 2);
    }
    // soft brush blotches
    for (let i = 0; i < 140; i++) {
      const x = r() * 540, y = r() * 960, rr = 10 + r() * 40;
      const gr = g.createRadialGradient(x, y, 0, x, y, rr);
      const v = r() < 0.5 ? '0,0,0' : '255,255,255';
      gr.addColorStop(0, `rgba(${v},0.035)`); gr.addColorStop(1, `rgba(${v},0)`);
      g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    return grain;
  };

  // ---------- outside window view ----------
  function outside(ctx, x0, y0, w, h, night) {
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();
    const sky = ctx.createLinearGradient(0, y0, 0, y0 + h);
    if (night) { sky.addColorStop(0, '#0b1438'); sky.addColorStop(1, '#2a3570'); }
    else { sky.addColorStop(0, '#6cc3ff'); sky.addColorStop(1, '#cfeeff'); }
    ctx.fillStyle = sky; ctx.fillRect(x0, y0, w, h);
    const r = RM.rng(3);
    if (night) {
      for (let i = 0; i < 40; i++) { ctx.fillStyle = `rgba(255,255,230,${0.4 + r() * 0.6})`; ctx.fillRect(x0 + r() * w, y0 + r() * h * 0.5, 2.5, 2.5); }
      ctx.beginPath(); ctx.arc(x0 + w * 0.78, y0 + 70, 34, 0, TAU); ctx.fillStyle = '#fff6c9'; ctx.fill();
      ctx.beginPath(); ctx.arc(x0 + w * 0.78 + 14, y0 + 62, 30, 0, TAU); ctx.fillStyle = '#16204a'; ctx.fill();
    } else {
      [[0.25, 70, 1], [0.75, 130, 0.8]].forEach(([fx, fy, s]) => {
        ctx.fillStyle = '#fff';
        [[0, 0, 30], [28, -12, 34], [58, 0, 28], [30, 10, 30]].forEach(([dx, dy, rr]) => {
          ctx.beginPath(); ctx.arc(x0 + w * fx + dx * s, y0 + fy + dy * s, rr * s, 0, TAU); ctx.fill();
        });
      });
    }
    // far hazy rooftops
    ctx.fillStyle = night ? '#1e2858' : '#a9cfe6';
    for (let i = 0; i < 8; i++) { const bx = x0 + i * 52 - 10, bh = 60 + r() * 70; ctx.fillRect(bx, y0 + h * 0.52 - bh, 46, bh + 40); }
    // tree
    ctx.fillStyle = night ? '#16301f' : '#4fa356';
    [[0.1, 0.5, 70], [0.2, 0.42, 60], [0.04, 0.4, 55]].forEach(([fx, fy, rr]) => { ctx.beginPath(); ctx.arc(x0 + w * fx, y0 + h * fy, rr, 0, TAU); ctx.fill(); });
    // neighbour's house (the recurring mystery: attic window)
    const hx = x0 + w * 0.32, hy = y0 + h * 0.36, hw = w * 0.6;
    ctx.fillStyle = night ? '#3a3360' : '#f2d6a2';
    ctx.fillRect(hx, hy, hw, h);
    poly(ctx, [[hx - 20, hy], [hx + hw / 2, hy - 110], [hx + hw + 20, hy]]);
    ctx.fillStyle = night ? '#4a2632' : '#c0503a'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    ctx.strokeRect(hx, hy, hw, h);
    // attic window
    const ax = hx + hw / 2 - 22, ay = hy - 66;
    ctx.fillStyle = night ? '#141a35' : '#bfe6ff'; ctx.fillRect(ax, ay, 44, 44); ctx.strokeRect(ax, ay, 44, 44);
    line(ctx, ax + 22, ay, ax + 22, ay + 44, 3); line(ctx, ax, ay + 22, ax + 44, ay + 22, 3);
    RM.ATTIC = [ax, ay, 44, 44];
    // house windows
    [[0.15, 0.25], [0.6, 0.25]].forEach(([fx, fy]) => {
      const wx = hx + hw * fx, wy = hy + h * fy;
      ctx.fillStyle = night ? '#141a35' : '#bfe6ff'; ctx.fillRect(wx, wy, 60, 70); ctx.strokeRect(wx, wy, 60, 70);
      line(ctx, wx + 30, wy, wx + 30, wy + 70, 3);
    });
    // fence
    ctx.fillStyle = night ? '#4b4466' : '#fff8ea';
    for (let i = 0; i < 12; i++) {
      const fx = x0 + i * 30;
      poly(ctx, [[fx, y0 + h], [fx, y0 + h * 0.8], [fx + 11, y0 + h * 0.76], [fx + 22, y0 + h * 0.8], [fx + 22, y0 + h]]);
      ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- kitchen ----------
  function kitchen(mode) {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const night = mode !== 'day';
    const lampOn = mode === 'nightlit';
    ctx.lineJoin = 'round';

    // ceiling
    poly(ctx, [[0, 0], [W, 0], [W, -104], [1100, 180], [200, 180], [0, -104]]);
    ctx.fillStyle = '#efe6d2'; ctx.fillRect(0, 0, W, 190);
    // side walls
    const lw = ctx.createLinearGradient(0, 0, 200, 0);
    lw.addColorStop(0, '#e9c98f'); lw.addColorStop(1, '#f5dca8');
    poly(ctx, [[0, -104], [200, 180], [200, 1250], [0, 1441]]); ctx.fillStyle = lw; ctx.fill();
    const rw = ctx.createLinearGradient(1100, 0, W, 0);
    rw.addColorStop(0, '#f5dca8'); rw.addColorStop(1, '#e2bf82');
    poly(ctx, [[W, -104], [1100, 180], [1100, 1250], [W, 1441]]); ctx.fillStyle = rw; ctx.fill();
    // back wall with wallpaper stripes
    const bw = ctx.createLinearGradient(0, 180, 0, 1250);
    bw.addColorStop(0, '#fbe7b9'); bw.addColorStop(1, '#f6d99c');
    ctx.fillStyle = bw; ctx.fillRect(200, 180, 900, 1070);
    ctx.fillStyle = 'rgba(214,160,90,0.16)';
    for (let x = 212; x < 1100; x += 46) ctx.fillRect(x, 180, 14, 1070);
    // tiny dots in stripes
    ctx.fillStyle = 'rgba(200,120,70,0.18)';
    for (let x = 235; x < 1100; x += 46) for (let y = 200; y < 1240; y += 40) { ctx.beginPath(); ctx.arc(x + 7, y, 3, 0, TAU); ctx.fill(); }
    // edges
    line(ctx, 200, 180, 1100, 180, 5); line(ctx, 200, 180, 200, 1250, 5); line(ctx, 1100, 180, 1100, 1250, 5);
    line(ctx, 200, 180, 0, -104, 5); line(ctx, 1100, 180, W, -104, 5);
    // crown moulding
    ctx.fillStyle = '#fff3dc'; ctx.fillRect(200, 180, 900, 16); line(ctx, 200, 196, 1100, 196, 3);

    // floor tiles (checker in perspective)
    poly(ctx, [[200, 1250], [1100, 1250], [W, 1441], [W, H], [0, H], [0, 1441]]);
    ctx.save(); ctx.clip();
    ctx.fillStyle = '#e8dcc4'; ctx.fillRect(0, 1240, W, H);
    const zs = []; for (let z = 1; z > 0.18; z /= 1.16) zs.push(z);
    for (let i = 0; i < zs.length - 1; i++) {
      for (let u = -4; u < 4; u += 0.25) {
        if (((Math.round(u * 4) + i) & 1) === 0) continue;
        const a = proj(u, zs[i]), b = proj(u + 0.25, zs[i]), cc = proj(u + 0.25, zs[i + 1]), d = proj(u, zs[i + 1]);
        poly(ctx, [a, b, cc, d]); ctx.fillStyle = '#5f8f8c'; ctx.fill();
      }
    }
    ctx.strokeStyle = 'rgba(40,40,40,0.25)'; ctx.lineWidth = 1.5;
    for (let u = -4; u <= 4; u += 0.25) { const a = proj(u, 1), b = proj(u, 0.18); line(ctx, a[0], a[1], b[0], b[1], 1.5, 'rgba(30,30,30,0.25)'); }
    // floor cracks / scuffs
    line(ctx, 420, 1620, 470, 1660, 2, 'rgba(30,30,30,0.35)'); line(ctx, 470, 1660, 460, 1700, 2, 'rgba(30,30,30,0.35)');
    line(ctx, 980, 1780, 1040, 1800, 2, 'rgba(30,30,30,0.3)');
    // floor sheen
    const sh = ctx.createLinearGradient(0, 1250, 0, H);
    sh.addColorStop(0, 'rgba(255,255,255,0.18)'); sh.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = sh; ctx.fillRect(0, 1240, W, H);
    ctx.restore();
    line(ctx, 200, 1250, 1100, 1250, 5); line(ctx, 200, 1250, 0, 1441, 5); line(ctx, 1100, 1250, W, 1441, 5);
    // baseboards
    ctx.fillStyle = '#fff6e4'; ctx.fillRect(200, 1228, 900, 22); line(ctx, 200, 1228, 1100, 1228, 3);
    poly(ctx, [[200, 1228], [200, 1250], [0, 1441], [0, 1415]]); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();

    // ---- window ----
    const wx = 290, wy = 330, ww = 320, wh = 450;
    outside(ctx, wx, wy, ww, wh, night);
    // reflections
    ctx.save(); ctx.beginPath(); ctx.rect(wx, wy, ww, wh); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    poly(ctx, [[wx + 40, wy], [wx + 90, wy], [wx - 10, wy + wh], [wx - 60, wy + wh]]); ctx.fill();
    poly(ctx, [[wx + 200, wy], [wx + 220, wy], [wx + 120, wy + wh], [wx + 100, wy + wh]]); ctx.fill();
    ctx.restore();
    ctx.lineWidth = 14; ctx.strokeStyle = '#fffaf0'; ctx.strokeRect(wx, wy, ww, wh);
    line(ctx, wx + ww / 2, wy, wx + ww / 2, wy + wh, 10, '#fffaf0'); line(ctx, wx, wy + wh * 0.45, wx + ww, wy + wh * 0.45, 10, '#fffaf0');
    ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.strokeRect(wx - 7, wy - 7, ww + 14, wh + 14); ctx.strokeRect(wx + 7, wy + 7, ww - 14, wh - 14);
    // sill + plant
    rect(ctx, wx - 26, wy + wh + 4, ww + 52, 18, '#fffaf0', 4, 3);
    rect(ctx, wx + 30, wy + wh - 36, 44, 40, '#d0663b', 4, 4);
    ctx.fillStyle = '#3f9a4b';
    [[-18, -40], [0, -60], [18, -42], [-8, -28], [12, -24]].forEach(([dx, dy]) => {
      ctx.beginPath(); ctx.ellipse(wx + 52 + dx, wy + wh - 36 + dy * 0.8, 10, 20, dx * 0.03, 0, TAU); blob(ctx, '#3f9a4b', 3);
    });
    // curtains
    [[wx - 50, 1], [wx + ww + 50, -1]].forEach(([cx, sd]) => {
      ctx.beginPath(); ctx.moveTo(cx - 40 * sd, wy - 40); ctx.lineTo(cx + 40 * sd, wy - 40);
      ctx.quadraticCurveTo(cx + 10 * sd, wy + 200, cx + 30 * sd, wy + 330);
      ctx.lineTo(cx - 40 * sd, wy + 340); ctx.closePath(); blob(ctx, '#e85d5d', 4);
      for (let i = 1; i < 3; i++) line(ctx, cx - 40 * sd + i * 22 * sd, wy - 36, cx - 40 * sd + i * 18 * sd, wy + 330, 2.5, 'rgba(120,20,20,0.45)');
    });
    line(ctx, wx - 100, wy - 40, wx + ww + 100, wy - 40, 8);

    // ---- counter with sink, under window ----
    // top surface
    poly(ctx, [[200, 928], [700, 928], [712, 960], [200, 960]]); blob(ctx, '#d9d3c7', 4);
    rect(ctx, 200, 958, 512, 22, '#bfb6a6', 4);
    rect(ctx, 200, 980, 500, 248, '#4f8fb9', 5);
    // cabinet doors
    for (let i = 0; i < 3; i++) {
      rect(ctx, 214 + i * 162, 1000, 148, 210, '#5a9bc6', 4, 6);
      rect(ctx, 228 + i * 162, 1014, 120, 182, '#4f8fb9', 3, 4);
      rect(ctx, (i % 2 ? 236 : 324) + i * 162, 1090, 10, 34, '#e9e2d0', 3, 4);
    }
    // sink basin + faucet
    ctx.beginPath(); ctx.ellipse(450, 944, 90, 12, 0, 0, TAU); blob(ctx, '#8b8f99', 4);
    ctx.beginPath(); ctx.moveTo(450, 932); ctx.lineTo(450, 880); ctx.quadraticCurveTo(450, 862, 480, 864); ctx.lineTo(488, 880);
    ctx.lineWidth = 12; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 6; ctx.strokeStyle = '#d7dbe3'; ctx.stroke();
    // toaster
    rect(ctx, 590, 876, 90, 56, '#e05050', 4, 14);
    rect(ctx, 610, 868, 22, 10, '#333', 3, 3); rect(ctx, 642, 868, 22, 10, '#333', 3, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(600, 884, 8, 30);
    // utensil jar
    rect(ctx, 228, 870, 46, 60, '#f0c84a', 4, 6);
    line(ctx, 240, 870, 232, 830, 5); line(ctx, 252, 870, 256, 822, 5); line(ctx, 262, 870, 272, 836, 5);
    ctx.beginPath(); ctx.ellipse(256, 818, 9, 14, 0, 0, TAU); blob(ctx, '#8b6b4a', 3);

    // ---- wall clock ----
    RM.CLOCK = [720, 330, 56];

    // ---- shelf with jars right of window ----
    rect(ctx, 650, 560, 120, 14, '#a86b3c', 4, 3);
    rect(ctx, 660, 512, 30, 48, '#f6e1b0', 3, 5); rect(ctx, 700, 500, 30, 60, '#bfe3c9', 3, 5); rect(ctx, 738, 520, 24, 40, '#f3b3b3', 3, 5);
    // kid drawing frame on wall
    rect(ctx, 640, 640, 120, 150, '#fffdf6', 4, 3);
    ctx.save(); ctx.translate(700, 715); ctx.scale(0.22, 0.22);
    RM.drawChar(ctx, { kind: 'rudy', x: -90, y: 260, s: 1, expr: 'grin', noShadow: true, talk: 0 }, 1);
    RM.drawChar(ctx, { kind: 'mia', x: 110, y: 260, s: 1, expr: 'smug', noShadow: true, talk: 0 }, 1);
    ctx.restore();

    // ---- fridge ----
    // left side (toward VP)
    poly(ctx, [[800, 760], [788, 773], [788, 1250], [800, 1287]]); blob(ctx, '#c9d4dc', 4);
    const fg = ctx.createLinearGradient(800, 0, 1050, 0);
    fg.addColorStop(0, '#f4f8fb'); fg.addColorStop(0.7, '#e6eef3'); fg.addColorStop(1, '#cfdbe3');
    ctx.beginPath(); ctx.roundRect(800, 760, 250, 527, 14); ctx.fillStyle = fg; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
    line(ctx, 800, 930, 1050, 930, 5);
    rect(ctx, 818, 800, 12, 100, '#aeb8c0', 4, 6); rect(ctx, 818, 960, 12, 150, '#aeb8c0', 4, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(1020, 780, 10, 480);
    // magnets + drawing
    ctx.beginPath(); ctx.arc(900, 820, 13, 0, TAU); blob(ctx, '#ff5b5b', 3);
    ctx.beginPath(); ctx.arc(990, 860, 11, 0, TAU); blob(ctx, '#4dd0ff', 3);
    RM.star(ctx, 960, 800, 16, '#ffd23f');
    ctx.save(); ctx.translate(935, 1060); ctx.rotate(-0.06);
    rect(ctx, -60, -60, 120, 100, '#fff', 3);
    // crayon doodle: sun + house
    ctx.beginPath(); ctx.arc(-30, -32, 14, 0, TAU); ctx.fillStyle = '#ffcf3a'; ctx.fill();
    poly(ctx, [[0, 20], [0, -10], [22, -30], [44, -10], [44, 20]]); ctx.lineWidth = 3; ctx.strokeStyle = '#e0502a'; ctx.stroke();
    line(ctx, -55, 30, 55, 30, 3, '#3fae49');
    ctx.beginPath(); ctx.arc(0, -60, 7, 0, TAU); blob(ctx, '#ff5bb0', 3);
    ctx.restore();
    // fridge feet + shadow
    ctx.fillStyle = 'rgba(30,20,10,0.25)'; poly(ctx, [[790, 1287], [1060, 1287], [1080, 1300], [780, 1300]]); ctx.fill();

    // broom right of fridge
    line(ctx, 1080, 1240, 1092, 760, 9, INK); line(ctx, 1080, 1240, 1092, 760, 4, '#c98b4f');
    poly(ctx, [[1062, 1250], [1100, 1250], [1094, 1170], [1070, 1170]]); blob(ctx, '#e8c25a', 4);

    // ---- right wall: framed picture + calendar-ish board in perspective ----
    poly(ctx, [[1150, 420], [1240, 360], [1240, 560], [1150, 590]]); blob(ctx, '#7a4a2a', 5);
    poly(ctx, [[1162, 432], [1228, 388], [1228, 545], [1162, 572]]); blob(ctx, '#bfe3ff', 3);
    ctx.save(); poly(ctx, [[1162, 432], [1228, 388], [1228, 545], [1162, 572]]); ctx.clip();
    ctx.fillStyle = '#5bb36a'; ctx.fillRect(1150, 500, 100, 100);
    ctx.beginPath(); ctx.arc(1205, 430, 14, 0, TAU); ctx.fillStyle = '#ffd23f'; ctx.fill(); ctx.restore();
    // outlet
    poly(ctx, [[1150, 1100], [1176, 1088], [1176, 1130], [1150, 1140]]); blob(ctx, '#fff8ea', 3);

    // ---- doorway on left wall ----
    const door = [[40, 504], [160, 566], [160, 1288], [40, 1403]];
    poly(ctx, door);
    const hall = ctx.createLinearGradient(40, 0, 160, 0);
    hall.addColorStop(0, '#2a2236'); hall.addColorStop(1, '#4a3d52');
    ctx.fillStyle = hall; ctx.fill();
    // hallway hint: far wall + floor
    ctx.save(); poly(ctx, door); ctx.clip();
    ctx.fillStyle = '#5a4a60'; ctx.fillRect(40, 1200, 130, 250);
    ctx.fillStyle = '#3a2f44'; ctx.fillRect(110, 700, 50, 500);
    ctx.restore();
    // open door slab swung into the kitchen
    poly(ctx, [[160, 566], [235, 600], [235, 1340], [160, 1288]]); blob(ctx, '#c47a45', 5);
    poly(ctx, [[172, 620], [224, 644], [224, 900], [172, 880]]); blob(ctx, '#b06a3a', 3);
    poly(ctx, [[172, 960], [224, 980], [224, 1260], [172, 1236]]); blob(ctx, '#b06a3a', 3);
    ctx.beginPath(); ctx.arc(222, 980, 7, 0, TAU); blob(ctx, '#ffd23f', 3);
    // frame
    ctx.lineWidth = 14; ctx.strokeStyle = '#fff3dc'; poly(ctx, door); ctx.stroke();
    ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    // light switch
    poly(ctx, [[180, 840], [194, 846], [194, 886], [180, 882]]); blob(ctx, '#fffaf0', 3);
    line(ctx, 187, 856, 187, 868, 4);

    // ---- pendant lamp ----
    line(ctx, 650, 0, 650, 120, 4);
    poly(ctx, [[610, 120], [690, 120], [730, 178], [570, 178]]); blob(ctx, '#2f6f6b', 5);
    ctx.beginPath(); ctx.ellipse(650, 180, 22, 10, 0, 0, Math.PI); blob(ctx, lampOn ? '#fff6b0' : '#f2efe6', 3);

    // ---- cat bowl ----
    ctx.beginPath(); ctx.ellipse(1150, 1420, 38, 12, 0, 0, TAU); blob(ctx, '#ff8c42', 4);
    ctx.beginPath(); ctx.ellipse(1150, 1414, 26, 6, 0, 0, TAU); ctx.fillStyle = '#7a4a2a'; ctx.fill();

    // ---- lighting ----
    if (mode === 'day') {
      // sunlight patch on floor from window
      ctx.save(); ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = 'rgba(255,240,180,0.7)';
      poly(ctx, [[380, 1300], [640, 1300], [760, 1600], [420, 1600]]); ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(255,240,190,0.18)';
      poly(ctx, [[290, 330], [610, 330], [760, 1600], [420, 1600]]); ctx.fill();
    }
    if (lampOn) {
      const g = ctx.createRadialGradient(650, 260, 20, 650, 600, 900);
      g.addColorStop(0, 'rgba(255,230,150,0.35)'); g.addColorStop(1, 'rgba(255,230,150,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    // ambient occlusion corners
    const vg = ctx.createRadialGradient(650, 900, 300, 650, 900, 1200);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(40,20,10,0.25)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    // painted texture
    ctx.globalAlpha = 0.9; ctx.drawImage(RM.grain(), 0, 0, W, H); ctx.globalAlpha = 1;
    return c;
  }

  const cache = {};
  RM.kitchen = (mode) => cache[mode] || (cache[mode] = kitchen(mode));

  // ---------- foreground table (drawn over seated characters) ----------
  RM.table = function (ctx) {
    // legs
    [[70, 1478, 1740], [490, 1478, 1740], [120, 1420, 1610], [440, 1420, 1610]].forEach(([x, y1, y2]) => {
      RM.tube(ctx, [[x, y1], [x, y2]], 18, '#a5652f');
    });
    poly(ctx, [[90, 1398], [470, 1398], [540, 1480], [20, 1480]]); blob(ctx, '#d99a5b', 6);
    // wood grain
    ctx.save(); poly(ctx, [[90, 1398], [470, 1398], [540, 1480], [20, 1480]]); ctx.clip();
    for (let i = 0; i < 5; i++) line(ctx, 60 + i * 20, 1410 + i * 16, 520 - i * 10, 1414 + i * 15, 2, 'rgba(120,60,20,0.3)');
    ctx.restore();
    rect(ctx, 20, 1480, 520, 26, '#b9783e', 6);
    // fruit bowl
    ctx.beginPath(); ctx.ellipse(400, 1410, 55, 16, 0, 0, Math.PI); blob(ctx, '#f4f0e6', 4);
    [[370, 1398, '#ff5050'], [400, 1392, '#ffcc33'], [428, 1398, '#7ac74f']].forEach(([x, y, cl]) => { ctx.beginPath(); ctx.arc(x, y, 16, 0, TAU); blob(ctx, cl, 3.5); });
  };

  // ---------- props ----------
  RM.cookie = function (ctx, x, y, r, bites = 0) {
    ctx.save();
    if (bites > 0) {
      const p = new Path2D();
      p.rect(x - r * 2, y - r * 2, r * 4, r * 4);
      for (let i = 0; i < bites; i++) { const a = -0.6 + i * 0.9; p.arc(x + Math.cos(a) * r * 1.05, y + Math.sin(a) * r * 1.05, r * 0.42, 0, TAU); }
      ctx.clip(p, 'evenodd');
    }
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); blob(ctx, '#d99b57', Math.max(3, r * 0.14));
    ctx.fillStyle = '#5a3416';
    [[-0.4, -0.3], [0.3, -0.4], [0.1, 0.25], [-0.3, 0.35], [0.45, 0.2]].forEach(([dx, dy]) => {
      ctx.beginPath(); ctx.arc(x + dx * r, y + dy * r, r * 0.13, 0, TAU); ctx.fill();
    });
    ctx.restore();
  };

  /** jar: bottom-centre at (x,y). o: {lid:0..1 open, cookies:n, note:bool, glow} */
  RM.jar = function (ctx, x, y, s, o = {}) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    const P = new Path2D();
    P.moveTo(-50, -100); P.lineTo(50, -100); P.quadraticCurveTo(62, -96, 60, -80);
    P.lineTo(58, -12); P.quadraticCurveTo(56, 0, 40, 0); P.lineTo(-40, 0); P.quadraticCurveTo(-56, 0, -58, -12);
    P.lineTo(-60, -80); P.quadraticCurveTo(-62, -96, -50, -100); P.closePath();
    ctx.fillStyle = 'rgba(205,236,255,0.75)'; ctx.fill(P);
    ctx.save(); ctx.clip(P);
    const n = o.cookies || 0;
    const spots = [[-28, -18], [6, -16], [36, -20], [-16, -46], [22, -48], [0, -74], [-34, -72], [34, -76]];
    for (let i = 0; i < Math.min(n, spots.length); i++) RM.cookie(ctx, spots[i][0], spots[i][1], 22);
    if (o.note) {
      ctx.save(); ctx.translate(2, -26); ctx.rotate(-0.15);
      rect(ctx, -30, -24, 60, 46, '#fffdf2', 3);
      line(ctx, -20, -10, 18, -12, 2, '#8e44d8');
      ctx.restore();
    }
    ctx.restore();
    ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke(P);
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(-46, -86, 9, 70);
    // label band (no text) — red gingham ribbon
    rect(ctx, -58, -60, 116, 14, '#ff6b6b', 3);
    // lid
    ctx.save();
    const lo = o.lid || 0;
    ctx.translate(56 + lo * 62, -100 + lo * 100); ctx.rotate(lo * 1.45);
    rect(ctx, -112, -18, 112, 20, '#d9534f', 5, 6);
    ctx.beginPath(); ctx.arc(-56, -26, 11, 0, TAU); blob(ctx, '#d9534f', 4);
    ctx.restore();
    ctx.restore();
  };

  RM.chair = function (ctx, x, y, s = 1) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    // back legs + backrest
    RM.tube(ctx, [[-44, -130], [-44, -300]], 12, '#b87333'); RM.tube(ctx, [[44, -130], [44, -300]], 12, '#b87333');
    rect(ctx, -52, -300, 104, 34, '#c98242', 5, 6); rect(ctx, -46, -230, 92, 16, '#c98242', 4, 4);
    // legs
    [[-48, -6], [48, -6]].forEach(([lx]) => RM.tube(ctx, [[lx, -126], [lx * 1.05, 0]], 13, '#a8652a'));
    RM.tube(ctx, [[-40, -54], [40, -54]], 8, '#a8652a');
    rect(ctx, -62, -142, 124, 20, '#d38f4e', 5, 6);
    ctx.restore();
  };
  RM.crate = function (ctx, x, y, s = 1) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    rect(ctx, -62, -96, 124, 96, '#e0b26a', 5, 4);
    for (let i = 1; i < 3; i++) line(ctx, -62, -96 + i * 32, 62, -96 + i * 32, 3.5);
    rect(ctx, -62, -96, 14, 96, '#c99550', 4); rect(ctx, 48, -96, 14, 96, '#c99550', 4);
    ctx.restore();
  };
  RM.bucket = function (ctx, x, y, s = 1) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    poly(ctx, [[-52, 0], [52, 0], [38, -82], [-38, -82]]); blob(ctx, '#3fa0e0', 5);
    line(ctx, -50, -14, 50, -14, 3.5); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-30, -74, 8, 56);
    ctx.restore();
  };
  RM.book = function (ctx, x, y, s = 1) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    rect(ctx, -58, -40, 116, 40, '#7b4bd1', 5, 4);
    rect(ctx, -50, -32, 100, 24, '#fff8e6', 3, 2);
    for (let i = 0; i < 4; i++) line(ctx, -46, -27 + i * 5, 46, -27 + i * 5, 1.5, 'rgba(0,0,0,0.3)');
    ctx.restore();
  };
  RM.flashlight = function (ctx) {
    ctx.save(); ctx.rotate(-Math.PI / 2 + 0.2);
    rect(ctx, -10, -8, 52, 18, '#4b5563', 4, 4);
    poly(ctx, [[40, -12], [58, -18], [58, 22], [40, 14]]); blob(ctx, '#ffd23f', 4);
    ctx.restore();
  };
  RM.juice = function (ctx) {
    rect(ctx, -16, -52, 32, 50, '#ff9f1c', 4, 4);
    rect(ctx, -16, -40, 32, 14, '#7ac74f', 3);
    line(ctx, 8, -52, 14, -78, 7); line(ctx, 8, -52, 14, -78, 3, '#ff5bb0');
  };
  RM.bulb = function (ctx, x, y, r, k) {
    ctx.save(); ctx.translate(x, y); ctx.scale(r / 60, r / 60);
    ctx.globalAlpha = RM.clamp(k * 3);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      line(ctx, Math.cos(a) * 78, Math.sin(a) * 78 - 10, Math.cos(a) * (100 + k * 20), Math.sin(a) * (100 + k * 20) - 10, 8, '#ffcf3a');
    }
    ctx.beginPath(); ctx.arc(0, -14, 56, Math.PI * 0.8, Math.PI * 2.2); ctx.lineTo(22, 40); ctx.lineTo(-22, 40); ctx.closePath();
    blob(ctx, '#fff06a', 7);
    rect(ctx, -24, 40, 48, 26, '#9aa5b1', 6, 6);
    ctx.beginPath(); ctx.moveTo(-14, 18); ctx.lineTo(-6, -6); ctx.lineTo(6, 12); ctx.lineTo(14, -10); ctx.lineWidth = 5; ctx.strokeStyle = '#e09a00'; ctx.stroke();
    ctx.restore();
  };
  RM.burst = function (ctx, x, y, R, rot, txt, fill = '#ffe14d', inner = '#ff5b3a') {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    const spikes = 14;
    [[1, fill], [0.72, inner]].forEach(([k, cl]) => {
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const a = (i * Math.PI) / spikes;
        const rr = (i % 2 ? R * 0.68 : R) * k * (i % 4 === 0 ? 1.08 : 1);
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath(); blob(ctx, cl, 8);
    });
    if (txt) {
      ctx.font = `900 ${R * 0.72}px Montserrat`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = R * 0.12; ctx.strokeStyle = INK; ctx.strokeText(txt, 0, 4); ctx.fillStyle = '#fff'; ctx.fillText(txt, 0, 4);
    }
    ctx.restore();
  };
  RM.dust = function (ctx, x, y, k, seed = 1) {
    const r = RM.rng(seed);
    ctx.save(); ctx.globalAlpha = 1 - RM.clamp((k - 0.5) * 2);
    for (let i = 0; i < 12; i++) {
      const a = r() * Math.PI - Math.PI, d = (40 + r() * 160) * RM.easeOut(k);
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * d * 1.4, y + Math.sin(a) * d * 0.5, (30 + r() * 40) * (0.5 + k), 0, TAU);
      blob(ctx, '#eee6d8', 5);
    }
    ctx.restore();
  };
  RM.speedLines = function (ctx, cx, cy, k, seed = 2, col = 'rgba(255,255,255,0.85)') {
    const r = RM.rng(seed);
    ctx.save(); ctx.globalAlpha = k;
    for (let i = 0; i < 46; i++) {
      const a = r() * TAU, r0 = 420 + r() * 200, r1 = 1300;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a - 0.012) * r1, cy + Math.sin(a - 0.012) * r1);
      ctx.lineTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a + 0.012) * r1, cy + Math.sin(a + 0.012) * r1);
      ctx.fillStyle = col; ctx.fill();
    }
    ctx.restore();
  };
  RM.clockFace = function (ctx, x, y, r, hourAng, minAng) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); blob(ctx, '#fffdf4', 7);
    ctx.beginPath(); ctx.arc(x, y, r * 0.86, 0, TAU); ctx.lineWidth = 3; ctx.strokeStyle = '#d9534f'; ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      line(ctx, x + Math.sin(a) * r * 0.7, y - Math.cos(a) * r * 0.7, x + Math.sin(a) * r * 0.8, y - Math.cos(a) * r * 0.8, i % 3 ? 3 : 6);
    }
    line(ctx, x, y, x + Math.sin(hourAng) * r * 0.45, y - Math.cos(hourAng) * r * 0.45, r * 0.11);
    line(ctx, x, y, x + Math.sin(minAng) * r * 0.66, y - Math.cos(minAng) * r * 0.66, r * 0.07);
    ctx.beginPath(); ctx.arc(x, y, r * 0.08, 0, TAU); ctx.fillStyle = INK; ctx.fill();
  };
  // Mia's doodle note (a smug self-portrait with tongue out)
  RM.note = function (ctx, x, y, s, rot = 0) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
    rect(ctx, -120, -140, 240, 270, '#fffdf2', 6, 4);
    for (let i = 0; i < 8; i++) line(ctx, -110, -100 + i * 30, 110, -100 + i * 30, 1.5, 'rgba(70,130,220,0.35)');
    line(ctx, -80, -140, -80, 130, 2, 'rgba(230,80,80,0.5)');
    ctx.strokeStyle = '#6a2fbf'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, 70, 0, TAU); ctx.stroke(); // head
    [-1, 1].forEach((sd) => { ctx.beginPath(); ctx.arc(sd * 72, -30, 20, 0, TAU); ctx.stroke(); }); // buns
    ctx.beginPath(); ctx.moveTo(-60, -30); for (let i = 0; i <= 8; i++) ctx.lineTo(-60 + i * 15, i % 2 ? -14 : -34); ctx.stroke(); // fringe
    ctx.beginPath(); ctx.moveTo(-36, 6); ctx.lineTo(-14, 6); ctx.moveTo(14, 6); ctx.lineTo(36, 6); ctx.stroke(); // smug eyes
    ctx.beginPath(); ctx.arc(-25, 14, 6, 0, TAU); ctx.arc(25, 14, 6, 0, TAU); ctx.fillStyle = '#6a2fbf'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(-26, 36); ctx.quadraticCurveTo(0, 50, 30, 30); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(6, 52, 12, 14, 0, 0, Math.PI); ctx.fillStyle = '#ff7f8c'; ctx.fill(); ctx.stroke(); // tongue out
    // a crumb trail drawn as dots + small cookie
    ctx.fillStyle = '#6a2fbf';
    RM.cookie(ctx, 80, 92, 18, 1);
    ctx.restore();
  };
})();
