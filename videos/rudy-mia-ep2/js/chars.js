/* Rudy & Mia — character rig (canvas 2D).
 * Sketch-cartoon style: white ball heads, thick black outlines, stick limbs,
 * full clothes. Designs are locked here; scenes only pass poses + expressions.
 *
 * Angles: 0 = pointing straight down, +PI/2 = pointing toward the character's
 * front (+x in local space), PI = straight up. Local space: feet at (0,0), y up = negative.
 */
(function () {
  const RM = (window.RM = window.RM || {});
  const INK = (RM.INK = '#17120e');
  const LW = (RM.LW = 7);
  const TAU = Math.PI * 2;

  RM.clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  RM.lerp = (a, b, k) => a + (b - a) * k;
  RM.seg = (t, a, b) => RM.clamp((t - a) / (b - a));
  RM.ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
  RM.easeOut = (k) => 1 - Math.pow(1 - k, 3);
  RM.easeIn = (k) => k * k * k;
  RM.back = (k) => {
    const c1 = 1.9, c3 = c1 + 1;
    return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
  };
  RM.elastic = (k) =>
    k === 0 || k === 1 ? k : Math.pow(2, -10 * k) * Math.sin((k * 10 - 0.75) * (TAU / 3)) + 1;
  RM.rng = function (a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const pt = (x, y, a, len) => [x + Math.sin(a) * len, y + Math.cos(a) * len];

  // ---------- low-level strokes ----------
  function tube(ctx, pts, w, fill, o = 5) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.strokeStyle = INK;
    ctx.lineWidth = w + o * 2;
    ctx.stroke();
    ctx.strokeStyle = fill;
    ctx.lineWidth = w;
    ctx.stroke();
  }
  function stick(ctx, pts, w = LW) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.strokeStyle = INK;
    ctx.lineWidth = w;
    ctx.stroke();
  }
  function blob(ctx, fill, lw = LW) {
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = lw;
    ctx.strokeStyle = INK;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  RM.tube = tube; RM.stick = stick; RM.blob = blob;

  // ---------- specs ----------
  const SPEC = {
    rudy: {
      hipY: -108, thigh: 54, shin: 54, hipX: 17, legW: 30, legFill: '#3d6fc4', legStyle: 'tube',
      shoulder: [52, -222], upper: 50, fore: 46, armW: 30, armFill: '#ff7a1a',
      headY: -322, headR: 90, shoe: 1.05, shadowW: 70, hand: 13,
    },
    mia: {
      hipY: -70, thigh: 36, shin: 36, hipX: 14, legStyle: 'stick',
      shoulder: [40, -156], upper: 36, fore: 34, armStyle: 'stick',
      headY: -250, headR: 84, shoe: 0.85, shadowW: 56, hand: 11,
    },
    mom: {
      hipY: -146, thigh: 73, shin: 73, hipX: 19, legW: 30, legFill: '#3c4660', legStyle: 'tube',
      shoulder: [56, -282], upper: 62, fore: 58, armW: 28, armFill: '#1fa59f',
      headY: -386, headR: 86, shoe: 1.1, shadowW: 72, hand: 13,
    },
  };
  RM.SPEC = SPEC;

  // ---------- poses ----------
  RM.ARMS = {
    down: { L: [-0.16, -0.06], R: [0.16, 0.06] },
    hips: { L: [-0.95, 0.75], R: [0.95, -0.75] },
    up: { L: [-2.75, -2.95], R: [2.75, 2.95] },
    cheer: { L: [-2.4, -2.9], R: [2.4, 2.9] },
    head: { L: [-2.35, 1.0], R: [2.35, -1.0] }, // hands on head
    cross: { L: [-0.35, 1.75], R: [0.35, -1.75] },
    rub: { L: [-0.2, 1.4], R: [0.2, -1.4] },
    shrug: { L: [-1.1, -2.4], R: [1.1, 2.4] },
    cheeks: { L: [-0.25, 2.55], R: [0.25, -2.55] },
  };
  RM.walk = function (p, A = 0.45) {
    const k = (ph) => {
      const th = A * Math.sin(ph);
      const bend = Math.max(0, Math.sin(ph + Math.PI / 2)) * 0.7;
      return [th, th - bend];
    };
    return {
      legL: k(p), legR: k(p + Math.PI),
      bob: Math.abs(Math.cos(p)) * 7,
      armL: [-0.15 - A * 0.5 * Math.sin(p), -0.1 - A * 0.4 * Math.sin(p)],
      armR: [0.15 - A * 0.5 * Math.sin(p + Math.PI), 0.2 - A * 0.4 * Math.sin(p + Math.PI)],
    };
  };
  // tiptoe sneak: high knees, crouched
  RM.sneak = function (p) {
    const k = (ph) => {
      const lift = Math.max(0, Math.sin(ph));
      const th = 0.35 * Math.cos(ph) + lift * 0.9;
      return [th, th - lift * 1.9 - 0.15];
    };
    return { legL: k(p), legR: k(p + Math.PI), bob: Math.abs(Math.sin(p)) * 10 };
  };

  // ---------- face ----------
  const EXPR = {
    normal: { mouth: 'smile', mw: 20 },
    happy: { mouth: 'bigsmile', mw: 30, brow: [-0.15, -0.15, -6] },
    grin: { mouth: 'grin', mw: 42, brow: [-0.1, -0.1, -4] },
    shock: { eyeS: 1.32, pupil: 4, brow: [-0.15, -0.15, -20], mouth: 'O', mw: 20, open: 1 },
    scream: { eyeS: 1.38, pupil: 4, brow: [-0.35, -0.35, -22], mouth: 'scream' },
    smug: { lid: 0.48, lidA: [0.0, 0.0], brow: [-0.3, 0.2, -2], mouth: 'smirk', look: [0.6, 0] },
    angry: { lid: 0.2, lidA: [0.4, 0.4], brow: [0.55, 0.55, 8], mouth: 'growl', red: 1, steam: 1 },
    stern: { lid: 0.15, lidA: [0.3, 0.3], brow: [0.45, 0.45, 6], mouth: 'flat' },
    sad: { brow: [-0.45, -0.45, -4], mouth: 'frown', pupil: 9 },
    cry: { brow: [-0.5, -0.5, -6], mouth: 'wail', tears: 1, lid: 0.25, lidA: [-0.35, -0.35] },
    scared: { eyeS: 1.22, pupil: 5, brow: [-0.45, -0.45, -14], mouth: 'wobble', sweat: 1, shake: 1 },
    evil: { lid: 0.38, lidA: [0.45, 0.45], brow: [0.65, 0.65, 4], mouth: 'evil', shadow: 1 },
    sleepy: { closed: 1, mouth: 'o', zz: 1, brow: [-0.1, -0.1, 2] },
    confused: { brow: [-0.4, 0.4, -6], mouth: 'squiggle', look: [0.3, -0.6], q: 1 },
    innocent: { eyeS: 1.28, pupil: 12, sparkle: 1, brow: [-0.35, -0.35, -10], mouth: 'smile', mw: 12, blush: 1 },
    melt: { happyEyes: 1, mouth: 'bigsmile', mw: 26, blush: 1, brow: [-0.3, -0.3, -10] },
    dizzy: { spiral: 1, mouth: 'wobble', stars: 1 },
    chew: { lid: 0.42, mouth: 'chew', blush: 0, brow: [-0.2, 0.15, -2], look: [0.4, 0] },
    wink: { wink: 1, mouth: 'smirk', brow: [-0.3, 0.25, -4] },
    sneaky: { lid: 0.35, lidA: [0.2, 0.2], brow: [0.35, 0.35, 4], mouth: 'smirk', look: [0.8, 0] },
  };
  RM.EXPR = EXPR;

  function eye(ctx, ex, ey, e, side, o) {
    const s = e.eyeS || 1;
    const rx = 18 * s, ry = 25 * s;
    if (e.closed || (e.wink && side > 0)) {
      ctx.beginPath();
      ctx.moveTo(ex - rx, ey + 2);
      ctx.quadraticCurveTo(ex, ey + 12, ex + rx, ey + 2);
      ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.stroke();
      return;
    }
    if (e.happyEyes) {
      ctx.beginPath();
      ctx.moveTo(ex - rx, ey + 6);
      ctx.quadraticCurveTo(ex, ey - 18, ex + rx, ey + 6);
      ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.stroke();
      return;
    }
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx, ry, 0, 0, TAU);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.save();
    ctx.clip();
    const lk = o.look || e.look || [0, 0];
    const px = ex + lk[0] * rx * 0.45, py = ey + lk[1] * ry * 0.4 + 3;
    if (e.spiral) {
      ctx.beginPath();
      for (let i = 0; i < 40; i++) {
        const a = i * 0.45 + (o.t || 0) * 8 * side, r = i * 0.45;
        const x = ex + Math.cos(a) * r, y = ey + Math.sin(a) * r;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
    } else {
      const pr = e.pupil || 8;
      ctx.beginPath();
      ctx.ellipse(px, py, pr, pr * 1.15, 0, 0, TAU);
      ctx.fillStyle = INK; ctx.fill();
      if (e.sparkle || pr >= 9) {
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(px - pr * 0.35, py - pr * 0.4, pr * 0.32, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(px + pr * 0.35, py + pr * 0.35, pr * 0.15, 0, TAU); ctx.fill();
      }
    }
    // lid
    let lid = Math.max(e.lid || 0, o.blink || 0);
    if (lid > 0.01) {
      const la = (e.lidA ? e.lidA[side > 0 ? 1 : 0] : 0) * -side;
      const ly = ey - ry + lid * ry * 2;
      ctx.save();
      ctx.translate(ex, ly);
      ctx.rotate(la);
      ctx.fillStyle = o.skin;
      ctx.fillRect(-rx * 2, -ry * 3, rx * 4, ry * 3);
      ctx.beginPath(); ctx.moveTo(-rx * 1.4, 0); ctx.lineTo(rx * 1.4, 0);
      ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx, ry, 0, 0, TAU);
    ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
  }

  function mouth(ctx, e, o) {
    const w = e.mw || 22;
    const y = 34;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = INK;
    const t = o.t || 0;
    const dark = '#4a1616', tongue = '#ff7f8c';
    switch (e.mouth) {
      case 'smile':
        ctx.beginPath(); ctx.moveTo(-w, y - 4); ctx.quadraticCurveTo(0, y + w * 0.6, w, y - 4);
        ctx.lineWidth = 6; ctx.stroke(); break;
      case 'flat':
        ctx.beginPath(); ctx.moveTo(-18, y + 2); ctx.lineTo(18, y + 2); ctx.lineWidth = 6; ctx.stroke(); break;
      case 'frown':
        ctx.beginPath(); ctx.moveTo(-20, y + 10); ctx.quadraticCurveTo(0, y - 8, 20, y + 10);
        ctx.lineWidth = 6; ctx.stroke(); break;
      case 'o':
        ctx.beginPath(); ctx.ellipse(0, y + 4, 7, 9, 0, 0, TAU); blob(ctx, dark, 5); break;
      case 'bigsmile': {
        const P = new Path2D(); P.moveTo(-w, y - 8); P.lineTo(w, y - 8);
        P.quadraticCurveTo(w * 0.9, y + w * 1.1, 0, y + w * 1.0);
        P.quadraticCurveTo(-w * 0.9, y + w * 1.1, -w, y - 8);
        P.closePath(); ctx.save(); ctx.fillStyle = dark; ctx.fill(P); ctx.clip(P);
        ctx.beginPath(); ctx.ellipse(0, y + w * 0.95, w * 0.55, w * 0.4, 0, 0, TAU); ctx.fillStyle = tongue; ctx.fill();
        ctx.restore(); ctx.lineWidth = 5.5; ctx.stroke(P); break;
      }
      case 'grin':
      case 'evil': {
        const W = e.mouth === 'evil' ? 50 : w;
        const lift = e.mouth === 'evil' ? 16 : 6;
        const P = new Path2D(); P.moveTo(-W, y - lift);
        P.quadraticCurveTo(0, y + 8, W, y - lift);
        P.quadraticCurveTo(W * 0.7, y + 34, 0, y + 34);
        P.quadraticCurveTo(-W * 0.7, y + 34, -W, y - lift);
        P.closePath(); ctx.save(); ctx.fillStyle = '#fff'; ctx.fill(P); ctx.clip(P);
        ctx.beginPath(); ctx.moveTo(-W, y + 14); ctx.quadraticCurveTo(0, y + 26, W, y + 10);
        ctx.lineWidth = 3.5; ctx.stroke();
        for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * W / 4, y - 10); ctx.lineTo(i * W / 4, y + 40); ctx.lineWidth = 3; ctx.stroke(); }
        ctx.restore(); ctx.lineWidth = 5.5; ctx.stroke(P); break;
      }
      case 'O': {
        const op = e.open == null ? 1 : e.open;
        const P = new Path2D(); P.ellipse(0, y + 14, 16 + 4 * op, 14 + 18 * op, 0, 0, TAU);
        ctx.save(); ctx.fillStyle = dark; ctx.fill(P); ctx.clip(P);
        ctx.beginPath(); ctx.ellipse(0, y + 32 + 14 * op, 14, 10, 0, 0, TAU); ctx.fillStyle = tongue; ctx.fill();
        ctx.restore(); ctx.lineWidth = 5.5; ctx.stroke(P); break;
      }
      case 'scream': {
        const P = new Path2D(); P.ellipse(0, y + 24, 30, 42, 0, 0, TAU);
        ctx.save(); ctx.fillStyle = dark; ctx.fill(P); ctx.clip(P);
        ctx.fillStyle = '#fff'; ctx.fillRect(-30, y - 20, 60, 14);
        ctx.beginPath(); ctx.ellipse(0, y + 62, 22, 16, 0, 0, TAU); ctx.fillStyle = tongue; ctx.fill();
        // uvula
        ctx.beginPath(); ctx.ellipse(0, y - 2, 4, 7, 0, 0, TAU); ctx.fillStyle = '#c2414e'; ctx.fill();
        ctx.restore(); ctx.lineWidth = 5.5; ctx.stroke(P); break;
      }
      case 'smirk':
        ctx.beginPath(); ctx.moveTo(-16, y + 4); ctx.quadraticCurveTo(6, y + 12, 26, y - 6);
        ctx.lineWidth = 6; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(24, y - 12); ctx.lineTo(29, y - 2); ctx.lineWidth = 4; ctx.stroke(); break;
      case 'growl': {
        const P = new Path2D(); P.roundRect(-26, y - 4, 52, 26, 8);
        ctx.save(); ctx.fillStyle = '#fff'; ctx.fill(P); ctx.clip(P);
        ctx.beginPath(); ctx.moveTo(-26, y + 9); ctx.lineTo(26, y + 9); ctx.lineWidth = 3.5; ctx.stroke();
        for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 10, y - 4); ctx.lineTo(i * 10, y + 22); ctx.lineWidth = 3; ctx.stroke(); }
        ctx.restore(); ctx.lineWidth = 5.5; ctx.stroke(P); break;
      }
      case 'wobble':
        ctx.beginPath();
        for (let i = 0; i <= 12; i++) {
          const x = -22 + i * (44 / 12), yy = y + 6 + Math.sin(i * 1.6 + t * 30) * 4;
          i ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy);
        }
        ctx.lineWidth = 5.5; ctx.stroke(); break;
      case 'squiggle':
        ctx.beginPath(); ctx.moveTo(-18, y + 4);
        ctx.bezierCurveTo(-8, y - 6, 2, y + 14, 18, y);
        ctx.lineWidth = 6; ctx.stroke(); break;
      case 'wail': {
        const P = new Path2D(); P.moveTo(-30, y + 26); P.quadraticCurveTo(0, y - 16, 30, y + 26);
        P.quadraticCurveTo(0, y + 40, -30, y + 26); P.closePath();
        ctx.save(); ctx.fillStyle = dark; ctx.fill(P); ctx.clip(P);
        ctx.beginPath(); ctx.ellipse(0, y + 32, 16, 9, 0, 0, TAU); ctx.fillStyle = tongue; ctx.fill();
        ctx.restore(); ctx.lineWidth = 5.5; ctx.stroke(P); break;
      }
      case 'talk': {
        const a = Math.min(1.1, e.talkA || 0);
        const P = new Path2D();
        P.ellipse(0, y + 8, 13 + 9 * a + (e.mw || 22) * 0.12, 3 + 19 * a, 0, 0, TAU);
        ctx.save(); ctx.fillStyle = dark; ctx.fill(P); ctx.clip(P);
        ctx.beginPath(); ctx.ellipse(0, y + 12 + 18 * a, 13, 8, 0, 0, TAU); ctx.fillStyle = tongue; ctx.fill();
        if (a > 0.4) { ctx.fillStyle = '#fff'; ctx.fillRect(-30, y + 8 - (3 + 19 * a), 60, 6); }
        ctx.restore(); ctx.lineWidth = 5.5; ctx.stroke(P); break;
      }
      case 'chew': {
        const k = (Math.sin(t * 22) + 1) / 2;
        ctx.beginPath(); ctx.ellipse(6, y + 4, 12 + 4 * k, 4 + 8 * k, 0, 0, TAU);
        blob(ctx, dark, 5);
        // cheek bulge
        ctx.beginPath(); ctx.arc(34, y - 4, 13 + 3 * k, -1.2, 1.4); ctx.lineWidth = 4; ctx.stroke();
        break;
      }
    }
  }

  function brows(ctx, e) {
    const b = e.brow || [0, 0, 0];
    const s = e.eyeS || 1;
    const by = -8 - 25 * s - 12 + b[2];
    ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 6;
    [-1, 1].forEach((side, i) => {
      const a = b[i] * side; // positive = inner end down
      ctx.save(); ctx.translate(side * 30, by); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(-17, 0); ctx.quadraticCurveTo(0, -5, 17, 0); ctx.stroke();
      ctx.restore();
    });
  }

  // draws face + head extras; ctx at head center, units for r = 88
  RM.drawFace = function (ctx, exprName, o) {
    const e = Object.assign({}, EXPR[exprName] || EXPR.normal, o.exprMod || {});
    if (o.talk > 0.07) { e.mouth = 'talk'; e.talkA = o.talk; }
    const look = o.look || e.look || [0, 0];
    ctx.save();
    ctx.translate(8 + look[0] * 10, look[1] * 8);
    if (e.blush) {
      ctx.fillStyle = 'rgba(255,120,140,0.45)';
      ctx.beginPath(); ctx.ellipse(-48, 26, 15, 9, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(52, 26, 15, 9, 0, 0, TAU); ctx.fill();
    }
    eye(ctx, -30, -8, e, -1, Object.assign({}, o, { look }));
    eye(ctx, 30, -8, e, 1, Object.assign({}, o, { look }));
    brows(ctx, e);
    mouth(ctx, e, o);
    ctx.restore();
    return e;
  };

  function headExtras(ctx, e, t, R) {
    const k = R / 88;
    if (e.sweat) {
      for (let i = 0; i < 3; i++) {
        const ph = (t * 1.6 + i * 0.33) % 1;
        const x = (i === 1 ? -1 : 1) * (R + 6 + i * 4);
        const y = -R * 0.4 + ph * 90 * k;
        ctx.save(); ctx.globalAlpha = 1 - ph * 0.6; ctx.translate(x, y); ctx.scale(k, k);
        ctx.beginPath(); ctx.moveTo(0, -18); ctx.quadraticCurveTo(12, 2, 0, 8); ctx.quadraticCurveTo(-12, 2, 0, -18);
        blob(ctx, '#8fdcff', 4); ctx.restore();
      }
    }
    if (e.tears) {
      [-1, 1].forEach((side) => {
        ctx.save(); ctx.scale(k, k);
        const x0 = side * 30 + 8;
        ctx.beginPath(); ctx.moveTo(x0 - 4, 14);
        for (let i = 0; i <= 10; i++) ctx.lineTo(x0 + Math.sin(i * 0.9 + t * 20) * 3 + side * i * 1.5, 14 + i * 9);
        ctx.lineWidth = 20; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.stroke();
        ctx.lineWidth = 12; ctx.strokeStyle = '#8fdcff'; ctx.stroke();
        for (let j = 0; j < 4; j++) {
          const ph = (t * 3 + j * 0.25) % 1;
          ctx.beginPath(); ctx.arc(x0 + side * (20 + ph * 70), 105 + ph * 40 - Math.sin(ph * 3) * 40, 7, 0, TAU);
          blob(ctx, '#8fdcff', 3);
        }
        ctx.restore();
      });
    }
    if (e.steam) {
      [-1, 1].forEach((side) => {
        for (let i = 0; i < 3; i++) {
          const ph = (t * 1.8 + i / 3) % 1;
          ctx.save(); ctx.globalAlpha = 1 - ph;
          ctx.translate(side * (R * 0.75 + ph * 40 * k), -R * 0.85 - ph * 110 * k);
          ctx.beginPath(); ctx.arc(0, 0, (16 + ph * 22) * k, 0, TAU);
          blob(ctx, '#f4f4f4', 4); ctx.restore();
        }
      });
    }
    if (e.zz) {
      ctx.save(); ctx.fillStyle = INK; ctx.font = `900 ${40 * k}px Montserrat`;
      for (let i = 0; i < 3; i++) {
        const ph = (t * 0.7 + i / 3) % 1;
        ctx.globalAlpha = 1 - ph; ctx.fillText('z', R * 0.6 + ph * 60 * k, -R * 0.8 - ph * 90 * k);
      }
      ctx.restore();
    }
    if (e.q) {
      ctx.save(); ctx.font = `900 ${80 * k}px Montserrat`; ctx.lineWidth = 10 * k; ctx.strokeStyle = INK;
      ctx.fillStyle = '#ffe14d'; ctx.translate(R * 0.9, -R * 0.95); ctx.rotate(0.2 + Math.sin(t * 6) * 0.1);
      ctx.strokeText('?', 0, 0); ctx.fillText('?', 0, 0); ctx.restore();
    }
    if (e.stars) {
      for (let i = 0; i < 4; i++) {
        const a = t * 5 + (i * TAU) / 4;
        RM.star(ctx, Math.cos(a) * R * 0.9, -R * 1.05 + Math.sin(a) * R * 0.25, 13 * k, '#ffe14d');
      }
    }
  }

  RM.star = function (ctx, x, y, r, fill, n = 5, rot = 0) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = rot - Math.PI / 2 + (i * Math.PI) / n;
      const rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    blob(ctx, fill, 3.5);
  };

  // ---------- head + hair ----------
  function drawHead(ctx, kind, c, t) {
    const S = SPEC[kind];
    const R = S.headR;
    const k = R / 88;
    const ex = Object.assign({}, EXPR[c.expr || 'normal'] || EXPR.normal, c.exprMod || {});
    // behind-head pieces
    if (kind === 'mia') {
      [-1, 1].forEach((sd) => {
        ctx.beginPath(); ctx.arc(sd * 78, -44, 30, 0, TAU); blob(ctx, '#6b3a1e');
        ctx.beginPath(); ctx.arc(sd * 78 - sd * 6, -50, 9, 0, TAU); ctx.fillStyle = '#8a5230'; ctx.fill();
      });
    }
    if (kind === 'mom') {
      ctx.beginPath(); ctx.arc(-6, -R - 18, 34, 0, TAU); blob(ctx, '#5a3418');
      ctx.beginPath(); ctx.arc(-14, -R - 26, 10, 0, TAU); ctx.fillStyle = '#74462a'; ctx.fill();
    }
    // head ball
    const skin = ex.red ? '#ff9b8a' : '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU);
    ctx.fillStyle = skin; ctx.fill();
    if (ex.red) {
      ctx.save(); ctx.clip();
      const g = ctx.createLinearGradient(0, -R, 0, R);
      g.addColorStop(0, '#ffd2c4'); g.addColorStop(1, '#ff5d4a');
      ctx.fillStyle = g; ctx.fillRect(-R, -R, 2 * R, 2 * R); ctx.restore();
    }
    // subtle shading for roundness
    ctx.save(); ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.clip();
    ctx.fillStyle = 'rgba(30,40,80,0.07)';
    ctx.beginPath(); ctx.arc(-R * 0.25, -R * 0.3, R * 1.05, 0, TAU); ctx.arc(0, 0, R * 1.6, 0, TAU, true); ctx.fill();
    ctx.restore();
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU);
    ctx.lineWidth = LW + 1; ctx.strokeStyle = INK; ctx.stroke();

    ctx.save(); ctx.scale(k, k);
    RM.drawFace(ctx, c.expr || 'normal', {
      t, blink: c.blink || 0, look: c.look, skin: ex.red ? '#ffb4a6' : '#fff', exprMod: c.exprMod,
      talk: c.talk != null ? c.talk : RM.talkAt(kind, t),
    });
    ctx.restore();

    // hair on top
    if (kind === 'rudy') {
      ctx.beginPath();
      ctx.moveTo(-56, -68);
      const sp = [[-62, -112], [-34, -90], [-26, -142], [-4, -98], [10, -150], [24, -100], [48, -132], [46, -86], [70, -100], [58, -62]];
      sp.forEach((p) => ctx.lineTo(p[0], p[1]));
      ctx.quadraticCurveTo(0, -60, -56, -68);
      ctx.closePath();
      blob(ctx, '#4a2a12');
      ctx.beginPath(); ctx.moveTo(-20, -100); ctx.lineTo(-10, -80); ctx.moveTo(14, -112); ctx.lineTo(18, -86);
      ctx.lineWidth = 3; ctx.strokeStyle = '#7a4a24'; ctx.stroke();
    } else if (kind === 'mia') {
      ctx.beginPath();
      ctx.arc(0, 0, R + 1, Math.PI * 1.04, Math.PI * 1.96);
      const bangs = [[R * 0.86, -18], [58, -34], [40, -22], [22, -40], [4, -26], [-14, -42], [-32, -26], [-50, -40], [-66, -24], [-R * 0.88, -16]];
      bangs.forEach((p) => ctx.lineTo(p[0], p[1]));
      ctx.closePath();
      blob(ctx, '#6b3a1e');
      ctx.beginPath(); ctx.moveTo(-30, -70); ctx.quadraticCurveTo(-10, -60, 0, -76); ctx.lineWidth = 3; ctx.strokeStyle = '#8a5230'; ctx.stroke();
    } else if (kind === 'mom') {
      ctx.beginPath();
      ctx.arc(0, 0, R + 1, Math.PI * 0.98, Math.PI * 2.02);
      ctx.lineTo(R * 0.92, -6);
      ctx.quadraticCurveTo(R * 0.55, -48, 10, -50);
      ctx.quadraticCurveTo(-40, -52, -R * 0.94, 6);
      ctx.closePath();
      blob(ctx, '#5a3418');
      ctx.beginPath(); ctx.moveTo(-50, -66); ctx.quadraticCurveTo(0, -84, 50, -62); ctx.lineWidth = 3; ctx.strokeStyle = '#74462a'; ctx.stroke();
      // earrings
      [-1, 1].forEach((sd) => { ctx.beginPath(); ctx.arc(sd * (R - 2), 30, 6, 0, TAU); blob(ctx, '#ffd23f', 3); });
    }
    // evil shadow
    if (ex.shadow) {
      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, R - 3, 0, TAU); ctx.clip();
      const g = ctx.createLinearGradient(0, -R, 0, R * 0.2);
      g.addColorStop(0, 'rgba(40,10,70,0.75)'); g.addColorStop(1, 'rgba(40,10,70,0)');
      ctx.fillStyle = g; ctx.fillRect(-R, -R, 2 * R, 2 * R); ctx.restore();
    }
    headExtras(ctx, ex, t, R);
    return ex;
  }

  // ---------- body ----------
  function limb(ctx, S, x, y, ang, l1, l2, kind, isArm, fill, w) {
    const [a1, a2] = ang;
    const p1 = pt(x, y, a1, l1);
    const p2 = pt(p1[0], p1[1], a2, l2);
    return { p0: [x, y], p1, p2 };
  }

  function drawLeg(ctx, S, side, ang) {
    const x = side * S.hipX, y = S.hipY;
    const L = limb(ctx, S, x, y, ang, S.thigh, S.shin);
    if (S.legStyle === 'tube') tube(ctx, [L.p0, L.p1, L.p2], S.legW, S.legFill);
    else stick(ctx, [L.p0, L.p1, L.p2], LW + 1);
    // shoe
    ctx.save(); ctx.translate(L.p2[0], L.p2[1]); ctx.scale(S.shoe, S.shoe);
    ctx.beginPath(); ctx.ellipse(9, 2, 24, 13, 0, 0, TAU); ctx.fillStyle = INK; ctx.fill();
    ctx.beginPath(); ctx.ellipse(14, -3, 7, 3, -0.2, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill();
    ctx.restore();
  }

  function drawArm(ctx, S, side, ang, kind, holdFn, t, c) {
    const [sx, sy] = [side * S.shoulder[0], S.shoulder[1]];
    const L = limb(ctx, S, sx, sy, ang, S.upper, S.fore);
    if (S.armStyle === 'stick') {
      stick(ctx, [L.p0, L.p1, L.p2], LW + 1);
    } else {
      // sleeve covers most of the arm, short black wrist stick
      const k = 0.78;
      const wr = [L.p1[0] + (L.p2[0] - L.p1[0]) * k, L.p1[1] + (L.p2[1] - L.p1[1]) * k];
      stick(ctx, [wr, L.p2], LW + 1);
      tube(ctx, [L.p0, L.p1, wr], S.armW, S.armFill);
      // cuff
      ctx.save(); ctx.translate(wr[0], wr[1]); ctx.rotate(-ang[1]);
      ctx.beginPath(); ctx.roundRect(-S.armW / 2 - 2, -6, S.armW + 4, 10, 4);
      blob(ctx, kind === 'rudy' ? '#e0600c' : '#168a85', 4); ctx.restore();
    }
    // hand
    ctx.beginPath(); ctx.arc(L.p2[0], L.p2[1], S.hand, 0, TAU); ctx.fillStyle = INK; ctx.fill();
    if (holdFn) {
      ctx.save(); ctx.translate(L.p2[0], L.p2[1]);
      const m = ctx.getTransform();
      c._handScr = [m.e, m.f];
      holdFn(ctx, t, ang);
      ctx.restore();
      // thumb over item
      ctx.beginPath(); ctx.arc(L.p2[0] + 4, L.p2[1] - 2, S.hand * 0.6, 0, TAU); ctx.fillStyle = INK; ctx.fill();
    }
    return L;
  }

  function drawTorso(ctx, kind, S) {
    if (kind === 'rudy') {
      // hood behind neck
      ctx.beginPath(); ctx.ellipse(0, -244, 74, 26, 0, 0, TAU); blob(ctx, '#e8650f');
      ctx.beginPath();
      ctx.moveTo(-64, -98); ctx.lineTo(64, -98);
      ctx.quadraticCurveTo(66, -170, 62, -214);
      ctx.quadraticCurveTo(58, -242, 30, -244);
      ctx.lineTo(-30, -244);
      ctx.quadraticCurveTo(-58, -242, -62, -214);
      ctx.quadraticCurveTo(-66, -170, -64, -98);
      ctx.closePath(); blob(ctx, '#ff7a1a');
      // hem band
      ctx.beginPath(); ctx.roundRect(-66, -116, 132, 20, 6); blob(ctx, '#e8650f', 5);
      // pocket
      ctx.beginPath(); ctx.moveTo(-42, -122); ctx.lineTo(42, -122); ctx.lineTo(30, -168); ctx.lineTo(-30, -168); ctx.closePath();
      blob(ctx, '#f06d10', 4.5);
      // drawstrings
      [-1, 1].forEach((sd) => {
        ctx.beginPath(); ctx.moveTo(sd * 13, -238); ctx.quadraticCurveTo(sd * 16, -215, sd * 15, -194);
        ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
        ctx.beginPath(); ctx.ellipse(sd * 15, -190, 4.5, 6, 0, 0, TAU); blob(ctx, '#fff', 3);
      });
      // soft shading
      ctx.fillStyle = 'rgba(160,50,0,0.12)'; ctx.fillRect(28, -230, 30, 110);
    } else if (kind === 'mia') {
      ctx.beginPath();
      ctx.moveTo(-28, -176); ctx.lineTo(28, -176);
      ctx.quadraticCurveTo(44, -120, 74, -62);
      ctx.quadraticCurveTo(0, -48, -74, -62);
      ctx.quadraticCurveTo(-44, -120, -28, -176);
      ctx.closePath(); blob(ctx, '#8e44d8');
      // hem scallop + collar
      ctx.beginPath(); ctx.moveTo(-70, -68); ctx.quadraticCurveTo(0, -56, 70, -68); ctx.lineWidth = 3.5; ctx.strokeStyle = '#5e2a99'; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-26, -176); ctx.quadraticCurveTo(-12, -156, 0, -170); ctx.quadraticCurveTo(12, -156, 26, -176); ctx.closePath();
      blob(ctx, '#fff', 4);
      // little heart
      ctx.save(); ctx.translate(0, -122); ctx.scale(0.9, 0.9);
      ctx.beginPath(); ctx.moveTo(0, 8); ctx.bezierCurveTo(-16, -4, -8, -16, 0, -8); ctx.bezierCurveTo(8, -16, 16, -4, 0, 8);
      blob(ctx, '#ff8fc8', 3); ctx.restore();
    } else if (kind === 'mom') {
      ctx.beginPath();
      ctx.moveTo(-62, -136); ctx.lineTo(62, -136);
      ctx.quadraticCurveTo(66, -230, 62, -276);
      ctx.quadraticCurveTo(58, -302, 32, -304);
      ctx.lineTo(-32, -304);
      ctx.quadraticCurveTo(-58, -302, -62, -276);
      ctx.quadraticCurveTo(-66, -230, -62, -136);
      ctx.closePath(); blob(ctx, '#1fa59f');
      ctx.beginPath(); ctx.moveTo(-22, -304); ctx.lineTo(0, -272); ctx.lineTo(22, -304); ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath(); ctx.roundRect(-64, -150, 128, 16, 5); blob(ctx, '#3c4660', 5); // belt line of trousers
      ctx.fillStyle = 'rgba(0,60,60,0.14)'; ctx.fillRect(26, -290, 32, 140);
    }
  }

  /** Draw a character.
   * c: {kind, x, y, s, face(±1), expr, armL, armR, legL, legR, bob, lean, sq, rot, look, blink,
   *     holdR(ctx,t), holdL, noLegs, headTilt, headDY, shake}
   */
  RM.drawChar = function (ctx, c, t) {
    const kind = c.kind;
    const S = SPEC[kind];
    const ex = EXPR[c.expr] || EXPR.normal;
    ctx.save();
    let x = c.x, y = c.y;
    if (ex.shake || c.shake) x += Math.sin(t * 70) * 3 * (c.shake || 1);
    ctx.translate(x, y);
    const s = c.s || 1, f = c.face || 1, sq = c.sq || 0;
    ctx.scale(s * f * (1 + sq * 0.6), s * (1 - sq));
    if (c.rot) ctx.rotate(c.rot);
    if (!c.noShadow) {
      ctx.fillStyle = 'rgba(20,10,30,0.22)';
      ctx.beginPath(); ctx.ellipse(6, 6, S.shadowW, 13, 0, 0, TAU); ctx.fill();
    }
    const arms = RM.ARMS.down;
    const legL = c.legL || [0.05, 0.02], legR = c.legR || [-0.05, -0.02];
    if (!c.noLegs) {
      drawLeg(ctx, S, -1, legL);
      drawLeg(ctx, S, 1, legR);
    }
    // upper body
    ctx.save();
    ctx.translate(0, S.hipY);
    if (c.lean) ctx.rotate(c.lean);
    ctx.translate(0, -S.hipY - (c.bob || 0));
    drawArm(ctx, S, -1, c.armL || arms.L, kind, c.holdL, t, c);
    if (kind === 'mia') {
      // sleeves behind torso edges
    }
    drawTorso(ctx, kind, S);
    if (kind === 'mia') {
      ctx.beginPath(); ctx.arc(-36, -160, 19, 0, TAU); blob(ctx, '#a35ce8');
    }
    // head
    ctx.save();
    ctx.translate(0, S.headY + (c.headDY || 0));
    if (c.headTilt) ctx.rotate(c.headTilt);
    const m = ctx.getTransform();
    c._headScr = [m.e, m.f, Math.hypot(m.a, m.b) * S.headR];
    drawHead(ctx, kind, c, t);
    ctx.restore();
    drawArm(ctx, S, 1, c.armR || arms.R, kind, c.holdR, t, c);
    if (kind === 'mia') {
      ctx.beginPath(); ctx.arc(36, -160, 19, 0, TAU); blob(ctx, '#a35ce8');
    }
    ctx.restore();
    ctx.restore();
    return c;
  };

  // lip-sync: mouth opening from the pre-baked voice envelope (js/voice_data.js)
  RM.talkAt = function (kind, t) {
    const V = RM.VOICE;
    if (!V || !V.env[kind]) return 0;
    // RM._T is the output (voice) timeline when the episode is time-warped
    const tt = RM._T != null ? RM._T : t;
    const e = V.env[kind], f = tt * V.fps, i = Math.floor(f), k = f - i;
    return (e[i] || 0) * (1 - k) + (e[i + 1] || 0) * k;
  };

  // deterministic blinks (never on frame 0)
  RM.blinkAt = function (t, seed = 0) {
    const period = 2.7 + (seed % 3) * 0.45;
    const ph = (t + 1.3 + seed * 0.77) % period;
    if (t < 0.5) return 0;
    if (ph < 0.06) return ph / 0.06;
    if (ph < 0.14) return 1 - (ph - 0.06) / 0.08;
    return 0;
  };
})();
