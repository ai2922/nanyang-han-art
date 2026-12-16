// 汉画皮影戏 · 鸿门宴（Authentic Translucent Filigree Chinese Shadow Puppet Theater）

const ACTS = [
  {
    id: 'banquet',
    title: '第一幕 · 鸿门设宴',
    caption: '「沛公旦日从百余骑来见项王，至鸿门，谢曰……」项羽按剑端坐，刘邦戴高冠拱手致礼，席间暗流涌动。'
  },
  {
    id: 'sword',
    title: '第二幕 · 项庄舞剑',
    caption: '「军中无以为乐，请以剑舞。」项庄跃入幕心，广袖翻飞，长剑寒光直指沛公！'
  },
  {
    id: 'protect',
    title: '第三幕 · 项伯护主',
    caption: '「项伯亦拔剑起舞，常以身翼蔽沛公。」双剑交错，影签疾动，项庄终不得击。'
  },
  {
    id: 'freeze',
    title: '第四幕 · 定格石上',
    caption: '千载风云凝于一石。六位人物复归南阳汉画《鸿门宴》经典构图，静待后人细读。'
  }
];

// Draw translucent dyed-leather segment with backlit glow & filigree punch holes
function drawLeatherPiece(ctx, pathFn, fill, stroke, filigree = false) {
  ctx.save();
  ctx.shadowColor = 'rgba(255, 148, 42, 0.35)';
  ctx.shadowBlur = 7;
  pathFn();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  if (filigree) {
    // Traditional carved punch-hole cutouts (镂空透光点纹)
    ctx.fillStyle = 'rgba(255, 232, 178, 0.78)';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(i * 9, 0, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawLimb(ctx, x1, y1, x2, y2, w1, w2, fill, stroke, sleeve = false) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  ctx.save();
  ctx.shadowColor = 'rgba(255, 140, 36, 0.28)';
  ctx.shadowBlur = 5;
  ctx.beginPath();
  ctx.moveTo(x1 + nx * w1, y1 + ny * w1);
  ctx.lineTo(x2 + nx * w2, y2 + ny * w2);
  if (sleeve) {
    // Wide Han draping sleeve curve (汉代广袖)
    const mx = (x1 + x2) * 0.5 - nx * (w2 * 2.1);
    const my = (y1 + y2) * 0.5 - ny * (w2 * 2.1) + 10;
    ctx.quadraticCurveTo(mx, my, x1 - nx * w1, y1 - ny * w1);
  } else {
    ctx.lineTo(x2 - nx * w2, y2 - ny * w2);
    ctx.lineTo(x1 - nx * w1, y1 - ny * w1);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Brass joint rivet (皮影铜铆钉)
  ctx.beginPath();
  ctx.arc(x1, y1, 2.4, 0, Math.PI * 2);
  ctx.fillStyle = '#ffe2a8';
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.restore();
}

// Authentic profile head silhouette with nose, chin, cut-out eye & headgear
function drawProfileHead(ctx, x, y, crown, accent, stroke, hasBeard = false) {
  ctx.save();
  ctx.translate(x, y);

  // Translucent amber-ivory face profile
  ctx.beginPath();
  ctx.moveTo(-9, -9);
  ctx.quadraticCurveTo(6, -12, 10, -4);
  ctx.lineTo(13, 0); // nose tip
  ctx.lineTo(10, 3);
  ctx.lineTo(11, 7); // lips/chin
  ctx.quadraticCurveTo(5, 12, -5, 10);
  ctx.quadraticCurveTo(-11, 4, -9, -9);
  ctx.closePath();
  ctx.fillStyle = 'rgba(246, 206, 146, 0.9)';
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Traditional hollow-carved eye & eyebrow
  ctx.fillStyle = stroke;
  ctx.beginPath();
  ctx.ellipse(5, -2.5, 2.4, 1.3, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 238, 196, 0.9)';
  ctx.beginPath();
  ctx.arc(5.5, -2.5, 0.8, 0, Math.PI * 2);
  ctx.fill();

  if (hasBeard) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(9, 7);
    ctx.quadraticCurveTo(13, 18, 7, 26);
    ctx.moveTo(6, 9);
    ctx.quadraticCurveTo(8, 19, 3, 25);
    ctx.stroke();
  }

  // Headgear / Crown (镂空冠冕)
  ctx.fillStyle = 'rgba(34, 20, 16, 0.92)';
  if (crown === 'tall') {
    ctx.beginPath();
    ctx.moveTo(-10, -6);
    ctx.lineTo(-7, -28);
    ctx.lineTo(10, -25);
    ctx.lineTo(10, -6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Filigree gold dot on crown
    ctx.fillStyle = 'rgba(255, 224, 150, 0.85)';
    ctx.beginPath();
    ctx.arc(2, -16, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (crown === 'warrior') {
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(-5, -22);
    ctx.lineTo(11, -18);
    ctx.lineTo(9, -5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Flowing red pheasant plume (雉尾翎)
    ctx.strokeStyle = 'rgba(198, 46, 28, 0.88)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-5, -21);
    ctx.quadraticCurveTo(-28, -38, -42, -12);
    ctx.stroke();
  } else if (crown === 'cap') {
    ctx.beginPath();
    ctx.arc(-1, -10, 7.5, Math.PI, 0);
    ctx.fill();
  }
  ctx.restore();
}

function drawShadowPuppet(ctx, opts) {
  const {
    x, y, scale = 1, facing = 1,
    color = 'rgba(162, 40, 28, 0.82)',
    accent = 'rgba(228, 166, 68, 0.86)',
    kneeling = false,
    crown = 'cap',
    hasBeard = false,
    armR = -0.4, forearmR = -0.3,
    armL = 0.5,  forearmL = 0.2,
    lean = 0,
    hasSword = false,
    swordAngle = -0.3,
    tasselWave = 0,
    name = ''
  } = opts;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing * scale, scale);

  const stroke = 'rgba(24, 13, 8, 0.92)';
  const torsoTopY = kneeling ? -60 : -98;
  const hipY = kneeling ? -18 : -48;

  // Bamboo control rod (主影签)
  ctx.strokeStyle = 'rgba(48, 30, 16, 0.36)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, torsoTopY + 14);
  ctx.lineTo(-10, 62);
  ctx.stroke();

  ctx.save();
  ctx.rotate(lean);

  // Lower robe with carved lattice filigree
  drawLeatherPiece(ctx, () => {
    ctx.beginPath();
    if (kneeling) {
      ctx.moveTo(-23, hipY);
      ctx.quadraticCurveTo(-32, -4, -27, 4);
      ctx.lineTo(30, 4);
      ctx.quadraticCurveTo(25, -10, 19, hipY);
    } else {
      ctx.moveTo(-17, hipY);
      ctx.lineTo(-30, 4);
      ctx.lineTo(-9, 4);
      ctx.lineTo(0, -18);
      ctx.lineTo(10, 4);
      ctx.lineTo(30, 4);
      ctx.lineTo(17, hipY);
    }
    ctx.closePath();
  }, color, stroke, false);

  // Filigree cloud/diamond cutouts on lower robe (皮影镂空云纹)
  ctx.strokeStyle = 'rgba(255, 224, 158, 0.72)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-15, hipY + 9);
  ctx.lineTo(15, hipY + 9);
  ctx.moveTo(-19, hipY + 18);
  ctx.lineTo(19, hipY + 18);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 232, 178, 0.72)';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.arc(i * 10, hipY + 13.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Back arm (left)
  const shY = torsoTopY + 11;
  const elLX = Math.sin(armL) * 24;
  const elLY = shY + Math.cos(armL) * 24;
  const haLX = elLX + Math.sin(armL + forearmL) * 22;
  const haLY = elLY + Math.cos(armL + forearmL) * 22;
  drawLimb(ctx, -4, shY, elLX, elLY, 7.5, 6.5, color, stroke, true);
  drawLimb(ctx, elLX, elLY, haLX, haLY, 6, 4.5, accent, stroke, false);

  // Torso (translucent dyed leather with filigree chest)
  drawLeatherPiece(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-16, torsoTopY);
    ctx.lineTo(16, torsoTopY);
    ctx.lineTo(20, hipY);
    ctx.lineTo(-20, hipY);
    ctx.closePath();
  }, color, stroke, false);

  // Filigree lapel & sash
  ctx.strokeStyle = 'rgba(255, 226, 162, 0.78)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-10, torsoTopY + 2);
  ctx.lineTo(6, hipY - 6);
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.fillRect(-19, hipY - 7, 38, 7);

  // Profile head
  drawProfileHead(ctx, 2, torsoTopY - 14, crown, accent, stroke, hasBeard);

  // Front arm (right)
  const elRX = Math.sin(armR) * 26;
  const elRY = shY + Math.cos(armR) * 26;
  const haRX = elRX + Math.sin(armR + forearmR) * 24;
  const haRY = elRY + Math.cos(armR + forearmR) * 24;
  drawLimb(ctx, 4, shY, elRX, elRY, 8, 7, color, stroke, true);
  drawLimb(ctx, elRX, elRY, haRX, haRY, 6.5, 4.5, accent, stroke, false);

  // Hand rod
  ctx.strokeStyle = 'rgba(48, 30, 16, 0.34)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(haRX, haRY);
  ctx.lineTo(haRX + 14, 62);
  ctx.stroke();

  // Han long sword with red tassel (剑穗)
  if (hasSword) {
    ctx.save();
    ctx.translate(haRX, haRY);
    ctx.rotate(swordAngle);
    // Flowing red tassel
    ctx.strokeStyle = 'rgba(202, 42, 26, 0.9)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.quadraticCurveTo(-18, 10 + tasselWave * 8, -26, 18 + tasselWave * 12);
    ctx.stroke();
    // Guard
    ctx.fillStyle = accent;
    ctx.fillRect(-3, -10, 6, 20);
    // Blade with glowing edge
    ctx.shadowColor = 'rgba(255, 244, 210, 0.65)';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(3, -3.5);
    ctx.lineTo(76, -1.2);
    ctx.lineTo(86, 0);
    ctx.lineTo(76, 1.2);
    ctx.lineTo(3, 3.5);
    ctx.closePath();
    ctx.fillStyle = 'rgba(242, 248, 252, 0.92)';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();

  if (name) {
    ctx.scale(facing, 1);
    ctx.font = '700 13px "Noto Serif CJK SC", "Songti SC", serif';
    ctx.fillStyle = 'rgba(54, 30, 16, 0.92)';
    ctx.textAlign = 'center';
    ctx.fillText(name, 0, 24);
  }
  ctx.restore();
}

function drawTable(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(112, 34, 22, 0.86)';
  ctx.strokeStyle = 'rgba(24, 12, 8, 0.9)';
  ctx.lineWidth = 1.4;
  ctx.fillRect(-28, -22, 56, 6);
  ctx.strokeRect(-28, -22, 56, 6);
  ctx.fillRect(-22, -16, 6, 18);
  ctx.fillRect(16, -16, 6, 18);
  // Bronze wine vessel
  ctx.fillStyle = 'rgba(196, 148, 62, 0.9)';
  ctx.beginPath();
  ctx.moveTo(-9, -22);
  ctx.lineTo(-12, -35);
  ctx.lineTo(-1, -35);
  ctx.lineTo(-4, -22);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Ornate traditional corner lattice brackets (戏台雕花角花)
function drawProsceniumCorners(ctx, W, H) {
  ctx.save();
  ctx.strokeStyle = 'rgba(218, 164, 82, 0.55)';
  ctx.lineWidth = 2;
  const s = 34;
  const corners = [
    [12, 12, 1, 1], [W - 12, 12, -1, 1],
    [12, H - 12, 1, -1], [W - 12, H - 12, -1, -1]
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * s);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * s, cy);
    ctx.moveTo(cx + dx * 8, cy + dy * (s - 10));
    ctx.lineTo(cx + dx * 8, cy + dy * 8);
    ctx.lineTo(cx + dx * (s - 10), cy + dy * 8);
    ctx.stroke();
  }
  ctx.restore();
}

function createPercussion() {
  let ctx = null;
  function hit(type = 'drum') {
    try {
      ctx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      if (type === 'gong') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(195, now);
        osc.frequency.exponentialRampToValueAtTime(142, now + 0.95);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(138, now);
        osc.frequency.exponentialRampToValueAtTime(46, now + 0.14);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      }
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + (type === 'gong' ? 1.05 : 0.2));
    } catch {}
  }
  return { hit };
}

export function initShadowPlay(container) {
  const canvas = container.querySelector('.shadow-canvas');
  const captionEl = container.querySelector('.shadow-caption');
  const playBtn = container.querySelector('[data-shadow-play]');
  const soundBtn = container.querySelector('[data-shadow-sound]');
  const actButtons = [...container.querySelectorAll('[data-shadow-act]')];

  const ctx = canvas.getContext('2d');
  const percussion = createPercussion();

  // Drifting warm dust motes in the oil-lamp beam
  const motes = Array.from({ length: 18 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    r: 1 + Math.random() * 2,
    vy: -6 - Math.random() * 10,
    vx: (Math.random() - 0.5) * 8,
    a: 0.2 + Math.random() * 0.4
  }));

  let actIndex = 0;
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let autoAdvance = true;
  let finished = false;
  let onScreen = false;
  const replayBtn = container.querySelector('[data-stage-replay]');
  const actStatus = container.querySelector('.stage-act-status');
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
  }, { threshold: 0.01 }).observe(canvas);

  function syncPlayback() {
    playBtn.textContent = finished ? '重播演绎' : playing ? '暂停演绎' : '继续演绎';
    playBtn.setAttribute('aria-pressed', String(playing));
  }

  function replay() {
    autoAdvance = true;
    finished = false;
    playing = true;
    setAct(0);
    syncPlayback();
  }
  replayBtn.addEventListener('click', replay);
  let soundOn = false;
  let t = 0;
  let lastBeat = -1;
  let pointerTarget = null;

  function setAct(idx) {
    actIndex = idx;
    pointerTarget = null;
    t = 0;
    lastBeat = -1;
    captionEl.textContent = ACTS[actIndex].caption;
    actStatus.textContent = (actIndex + 1) + ' / ' + ACTS.length + ' · ' + ACTS[actIndex].title;
    finished = false;
    actButtons.forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === actIndex)));
    if (soundOn) percussion.hit('gong');
  }

  actButtons.forEach((btn, i) => btn.addEventListener('click', () => {
    autoAdvance = false;
    setAct(i);
    syncPlayback();
  }));

  playBtn?.addEventListener('click', () => {
    if (finished) {
      replay();
      return;
    }
    playing = !playing;
    syncPlayback();
  });

  soundBtn?.addEventListener('click', () => {
    soundOn = !soundOn;
    soundBtn.textContent = soundOn ? '锣鼓声：开' : '锣鼓声：关';
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    if (soundOn) percussion.hit('gong');
  });

  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    pointerTarget = {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height
    };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (!pointerTarget || !e.isPrimary) return;
    const rect = canvas.getBoundingClientRect();
    pointerTarget = {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height
    };
  });
  const endDrag = () => { pointerTarget = null; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('lostpointercapture', endDrag);
  canvas.addEventListener('blur', endDrag);
  canvas.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const step = event.key === 'ArrowRight' ? 1 : -1;
    const x = pointerTarget?.x ?? canvas.width * .61;
    pointerTarget = { x: Math.max(canvas.width * .36, Math.min(canvas.width * .78, x + step * 24)), y: canvas.height * .54 };
  });

  setAct(0);
  syncPlayback();

  let lastTime = performance.now();

  function render(now) {
    requestAnimationFrame(render);
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    if (!container.open || !onScreen || document.hidden) return;

    if (playing) {
      t += dt;
      if (soundOn && (actIndex === 1 || actIndex === 2)) {
        const beat = Math.floor(t * 2.2);
        if (beat !== lastBeat) {
          lastBeat = beat;
          percussion.hit(beat % 4 === 0 ? 'gong' : 'drum');
        }
      }
      if (autoAdvance && t > [9, 12, 11, 8][actIndex] && !pointerTarget) {
        if (actIndex < ACTS.length - 1) setAct(actIndex + 1);
        else {
          finished = true;
          playing = false;
          syncPlayback();
        }
      }
    }

    const W = canvas.width;
    const H = canvas.height;
    const floorY = H - 56;

    // 1. Warm backlit oiled-paper screen with authentic lamp vignette
    const flicker = 1 + Math.sin(t * 1000 * 0.008) * 0.025 + Math.cos(t * 1000 * 0.019) * 0.015;
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, 24, W * 0.5, H * 0.5, W * 0.62);
    bg.addColorStop(0, `rgba(255, 244, 208, ${0.98 * flicker})`);
    bg.addColorStop(0.5, 'rgba(232, 186, 114, 0.96)');
    bg.addColorStop(0.85, 'rgba(138, 76, 30, 0.98)');
    bg.addColorStop(1, 'rgba(66, 30, 12, 0.99)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle linen weave & distant Han cloud silhouettes
    ctx.strokeStyle = 'rgba(110, 68, 28, 0.06)';
    ctx.lineWidth = 1;
    for (let y = 16; y < H; y += 20) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    // Distant translucent cloud scroll silhouette
    ctx.fillStyle = 'rgba(128, 72, 28, 0.12)';
    ctx.beginPath();
    ctx.arc(W * 0.25, H * 0.26, 46, 0, Math.PI * 2);
    ctx.arc(W * 0.30, H * 0.24, 34, 0, Math.PI * 2);
    ctx.arc(W * 0.74, H * 0.25, 42, 0, Math.PI * 2);
    ctx.arc(W * 0.79, H * 0.27, 30, 0, Math.PI * 2);
    ctx.fill();

    // Top Han curtain valance
    ctx.fillStyle = 'rgba(36, 18, 12, 0.94)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(W, 0);
    ctx.lineTo(W, 34);
    for (let i = 6; i >= 0; i--) {
      const cx = (i / 6) * W;
      const px = ((i - 0.5) / 6) * W;
      ctx.quadraticCurveTo(px, 52, cx - W / 6, 32);
    }
    ctx.closePath();
    ctx.fill();

    // Stage floor
    ctx.fillStyle = 'rgba(38, 22, 14, 0.94)';
    ctx.fillRect(0, floorY + 4, W, H - floorY);

    drawTable(ctx, W * 0.69, floorY + 2);
    drawTable(ctx, W * 0.85, floorY + 2);

    const wave = Math.sin(t * 3.4);
    const fastWave = Math.sin(t * 6.2);

    // 2. Six translucent filigree Han puppets
    drawShadowPuppet(ctx, {
      x: W * 0.10, y: floorY, scale: 0.92, facing: 1,
      color: 'rgba(68, 56, 44, 0.84)', crown: 'none',
      armR: 0.25 + wave * 0.04, forearmR: -0.2, armL: 0.35,
      name: '仆从'
    });
    drawShadowPuppet(ctx, {
      x: W * 0.20, y: floorY, scale: 0.88, facing: 1,
      color: 'rgba(84, 66, 48, 0.84)', crown: 'cap',
      lean: 0.08, armR: 0.45, forearmR: -0.4, armL: 0.5,
      name: '仆从'
    });

    const xbProtect = actIndex === 2;
    const xbX = xbProtect ? W * 0.44 + Math.sin(t * 2.5) * 14 : W * 0.33;
    drawShadowPuppet(ctx, {
      x: xbX, y: floorY, scale: 0.98, facing: 1,
      color: 'rgba(38, 86, 94, 0.84)', accent: 'rgba(228, 178, 92, 0.88)',
      kneeling: !xbProtect, crown: 'cap', hasBeard: true,
      lean: xbProtect ? 0.12 : 0.06,
      armR: xbProtect ? -1.45 + fastWave * 0.35 : -0.6 + wave * 0.1,
      forearmR: xbProtect ? -0.45 : -0.7,
      armL: xbProtect ? 0.9 : -0.5,
      hasSword: xbProtect,
      swordAngle: -0.45 + fastWave * 0.3,
      tasselWave: fastWave,
      name: '项伯'
    });

    const xzDancing = actIndex === 1 || actIndex === 2;
    const xzX = actIndex === 1
      ? W * 0.51 + Math.sin(t * 2.2) * 26
      : actIndex === 2
        ? W * 0.56 + Math.sin(t * 3.0) * 14
        : W * 0.50;
    let xzArmR = xzDancing ? -1.85 + fastWave * 0.42 : -1.55 + wave * 0.08;
    let xzSword = xzDancing ? -0.35 + fastWave * 0.35 : -0.55;
    if (pointerTarget) {
      const ang = Math.atan2(pointerTarget.x - xzX, pointerTarget.y - (floorY - 86));
      xzArmR = -ang;
      xzSword = ang - Math.PI / 2;
    }

    // Subtle golden sword-arc gleam during sword dance
    if (xzDancing) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 240, 192, ${0.22 + Math.abs(fastWave) * 0.25})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(xzX + 26, floorY - 96, 68, -1.6 + fastWave * 0.3, -0.3 + fastWave * 0.3);
      ctx.stroke();
      ctx.restore();
    }

    drawShadowPuppet(ctx, {
      x: xzX, y: floorY, scale: 1.04, facing: 1,
      color: 'rgba(174, 38, 26, 0.84)', accent: 'rgba(238, 182, 82, 0.9)',
      kneeling: false, crown: 'warrior',
      lean: xzDancing ? 0.12 * wave : 0.04,
      armR: xzArmR, forearmR: -0.35,
      armL: xzDancing ? 1.15 - fastWave * 0.25 : 0.85,
      hasSword: true, swordAngle: xzSword,
      tasselWave: fastWave,
      name: '项庄'
    });

    drawShadowPuppet(ctx, {
      x: W * 0.69, y: floorY, scale: 0.98, facing: 1,
      color: 'rgba(132, 80, 34, 0.84)', accent: 'rgba(236, 188, 92, 0.88)',
      kneeling: true, crown: 'tall', hasBeard: true,
      lean: actIndex === 1 ? -0.08 : 0.06,
      armR: -0.75 + wave * 0.06, forearmR: -0.65,
      armL: -0.65, forearmL: -0.55,
      name: '刘邦'
    });

    drawShadowPuppet(ctx, {
      x: W * 0.87, y: floorY, scale: 1.06, facing: -1,
      color: 'rgba(34, 28, 34, 0.88)', accent: 'rgba(218, 158, 66, 0.9)',
      kneeling: true, crown: 'warrior', hasBeard: true,
      armR: -0.35, forearmR: -0.25,
      armL: 0.35,
      hasSword: true, swordAngle: 1.25,
      tasselWave: wave * 0.4,
      name: '项羽'
    });

    // Warm dust motes drifting in the lamp beam
    for (const m of motes) {
      m.y += m.vy * (playing ? dt : 0);
      m.x += m.vx * (playing ? dt : 0);
      if (m.y < 30) { m.y = floorY; m.x = Math.random() * W; }
      ctx.fillStyle = `rgba(255, 236, 188, ${m.a})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ornate theater proscenium frame
    ctx.strokeStyle = 'rgba(58, 22, 14, 0.96)';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, W - 10, H - 10);
    drawProsceniumCorners(ctx, W, H);
  }

  requestAnimationFrame(render);
}
