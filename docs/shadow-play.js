// 汉画皮影戏 · 鸿门宴（Interactive Chinese Shadow Puppet Theater）

const ACTS = [
  {
    id: 'banquet',
    title: '第一幕 · 鸿门设宴',
    caption: '「沛公旦日从百余骑来见项王，至鸿门，谢曰……」项羽按剑端坐，刘邦拱手致礼，席间暗流涌动。'
  },
  {
    id: 'sword',
    title: '第二幕 · 项庄舞剑',
    caption: '「军中无以为乐，请以剑舞。」项庄拔剑起舞，衣袖翻飞，剑锋直指沛公！'
  },
  {
    id: 'protect',
    title: '第三幕 · 项伯护主',
    caption: '「项伯亦拔剑起舞，常以身翼蔽沛公。」双剑交错，寒光闪动，项庄终不得击。'
  },
  {
    id: 'freeze',
    title: '第四幕 · 定格石上',
    caption: '千载风云凝于一石。六位人物复归南阳汉画《鸿门宴》构图，静待后人细读。'
  }
];

function drawPuppetLimb(ctx, x1, y1, x2, y2, w1, w2, fill, stroke) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  ctx.beginPath();
  ctx.moveTo(x1 + nx * w1, y1 + ny * w1);
  ctx.lineTo(x2 + nx * w2, y2 + ny * w2);
  ctx.lineTo(x2 - nx * w2, y2 - ny * w2);
  ctx.lineTo(x1 - nx * w1, y1 - ny * w1);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Joint pin (皮影关节铆钉)
  ctx.beginPath();
  ctx.arc(x1, y1, 2.3, 0, Math.PI * 2);
  ctx.fillStyle = '#f2d39c';
  ctx.fill();
}

function drawShadowPuppet(ctx, opts) {
  const {
    x, y, scale = 1, facing = 1,
    color = 'rgba(138, 42, 30, 0.88)',
    accent = 'rgba(214, 154, 72, 0.82)',
    kneeling = false,
    crown = 'cap',
    armR = -0.4, forearmR = -0.3,
    armL = 0.5,  forearmL = 0.2,
    lean = 0,
    hasSword = false,
    swordAngle = -0.3,
    showRods = true,
    name = ''
  } = opts;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing * scale, scale);

  const stroke = 'rgba(24, 14, 10, 0.92)';
  const torsoTopY = kneeling ? -58 : -96;
  const hipY = kneeling ? -18 : -48;

  // Subtle shadow-puppet control rods (竹影签)
  if (showRods) {
    ctx.strokeStyle = 'rgba(42, 28, 18, 0.42)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, torsoTopY + 12);
    ctx.lineTo(-10, 60);
    ctx.stroke();
  }

  ctx.save();
  ctx.rotate(lean);

  // Lower robe / legs
  ctx.beginPath();
  if (kneeling) {
    ctx.moveTo(-22, hipY);
    ctx.quadraticCurveTo(-30, -4, -26, 4);
    ctx.lineTo(28, 4);
    ctx.quadraticCurveTo(24, -10, 18, hipY);
  } else {
    ctx.moveTo(-16, hipY);
    ctx.lineTo(-28, 4);
    ctx.lineTo(-8, 4);
    ctx.lineTo(0, -18);
    ctx.lineTo(10, 4);
    ctx.lineTo(28, 4);
    ctx.lineTo(16, hipY);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Decorative carved filigree cutout on robe (皮影镂空纹样)
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-12, hipY + 8);
  ctx.lineTo(12, hipY + 8);
  ctx.moveTo(-16, hipY + 16);
  ctx.lineTo(16, hipY + 16);
  ctx.stroke();

  // Back arm (left)
  const shY = torsoTopY + 10;
  const elLX = Math.sin(armL) * 24;
  const elLY = shY + Math.cos(armL) * 24;
  const haLX = elLX + Math.sin(armL + forearmL) * 22;
  const haLY = elLY + Math.cos(armL + forearmL) * 22;
  drawPuppetLimb(ctx, -4, shY, elLX, elLY, 7, 6, color, stroke);
  drawPuppetLimb(ctx, elLX, elLY, haLX, haLY, 6, 4.5, accent, stroke);

  // Torso (Han wide-sleeve robe)
  ctx.beginPath();
  ctx.moveTo(-15, torsoTopY);
  ctx.lineTo(15, torsoTopY);
  ctx.lineTo(19, hipY);
  ctx.lineTo(-19, hipY);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Sash
  ctx.fillStyle = accent;
  ctx.fillRect(-18, hipY - 6, 36, 6);

  // Head (profile silhouette with cut-out eye)
  const headY = torsoTopY - 14;
  ctx.beginPath();
  ctx.arc(2, headY, 11, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(232, 188, 128, 0.92)';
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Cut-out eye & beard hint
  ctx.fillStyle = stroke;
  ctx.beginPath();
  ctx.arc(7, headY - 1, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Crown / headgear
  ctx.fillStyle = 'rgba(32, 22, 18, 0.94)';
  if (crown === 'tall') {
    ctx.beginPath();
    ctx.moveTo(-8, headY - 6);
    ctx.lineTo(-5, headY - 26);
    ctx.lineTo(9, headY - 24);
    ctx.lineTo(10, headY - 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (crown === 'warrior') {
    ctx.beginPath();
    ctx.moveTo(-9, headY - 5);
    ctx.lineTo(-4, headY - 21);
    ctx.lineTo(10, headY - 18);
    ctx.lineTo(9, headY - 5);
    ctx.closePath();
    ctx.fill();
    // Plume (雉尾)
    ctx.strokeStyle = 'rgba(186, 54, 34, 0.9)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-4, headY - 20);
    ctx.quadraticCurveTo(-24, headY - 34, -34, headY - 14);
    ctx.stroke();
  } else if (crown === 'cap') {
    ctx.beginPath();
    ctx.arc(0, headY - 10, 7, Math.PI, 0);
    ctx.fill();
  }

  // Front arm (right)
  const elRX = Math.sin(armR) * 26;
  const elRY = shY + Math.cos(armR) * 26;
  const haRX = elRX + Math.sin(armR + forearmR) * 24;
  const haRY = elRY + Math.cos(armR + forearmR) * 24;
  drawPuppetLimb(ctx, 4, shY, elRX, elRY, 7.5, 6.5, color, stroke);
  drawPuppetLimb(ctx, elRX, elRY, haRX, haRY, 6.5, 4.5, accent, stroke);

  // Hand rod
  if (showRods) {
    ctx.strokeStyle = 'rgba(42, 28, 18, 0.38)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(haRX, haRY);
    ctx.lineTo(haRX + 14, 60);
    ctx.stroke();
  }

  // Han long sword
  if (hasSword) {
    ctx.save();
    ctx.translate(haRX, haRY);
    ctx.rotate(swordAngle);
    // Guard
    ctx.fillStyle = accent;
    ctx.fillRect(-3, -9, 6, 18);
    // Blade
    ctx.beginPath();
    ctx.moveTo(3, -3.5);
    ctx.lineTo(74, -1.2);
    ctx.lineTo(82, 0);
    ctx.lineTo(74, 1.2);
    ctx.lineTo(3, 3.5);
    ctx.closePath();
    ctx.fillStyle = 'rgba(235, 240, 244, 0.9)';
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();

  // Nameplate below puppet
  if (name) {
    ctx.scale(facing, 1);
    ctx.font = '700 13px "Noto Serif CJK SC", "Songti SC", serif';
    ctx.fillStyle = 'rgba(54, 34, 20, 0.88)';
    ctx.textAlign = 'center';
    ctx.fillText(name, 0, 24);
  }
  ctx.restore();
}

function drawTable(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(92, 32, 22, 0.88)';
  ctx.strokeStyle = 'rgba(26, 14, 10, 0.9)';
  ctx.lineWidth = 1.4;
  ctx.fillRect(-26, -22, 52, 6);
  ctx.strokeRect(-26, -22, 52, 6);
  ctx.fillRect(-20, -16, 6, 18);
  ctx.fillRect(14, -16, 6, 18);
  // Wine vessel
  ctx.fillStyle = 'rgba(176, 134, 62, 0.9)';
  ctx.beginPath();
  ctx.moveTo(-8, -22);
  ctx.lineTo(-11, -34);
  ctx.lineTo(-1, -34);
  ctx.lineTo(-4, -22);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Simple Web Audio percussive drum/gong synthesizer for shadow play atmosphere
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
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(145, now + 0.9);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(135, now);
        osc.frequency.exponentialRampToValueAtTime(48, now + 0.14);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      }
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + (type === 'gong' ? 1.0 : 0.2));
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

  let actIndex = 1; // Start on the iconic sword dance act
  let playing = true;
  let soundOn = false;
  let t = 0;
  let lastBeat = -1;
  let pointerTarget = null;

  function setAct(idx) {
    actIndex = idx;
    t = 0;
    lastBeat = -1;
    if (captionEl) captionEl.textContent = ACTS[actIndex].caption;
    actButtons.forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === actIndex)));
    if (soundOn) percussion.hit('gong');
  }

  actButtons.forEach((btn, i) => btn.addEventListener('click', () => setAct(i)));

  playBtn?.addEventListener('click', () => {
    playing = !playing;
    playBtn.textContent = playing ? '暂停演绎' : '继续演绎';
    playBtn.setAttribute('aria-pressed', String(playing));
  });

  soundBtn?.addEventListener('click', () => {
    soundOn = !soundOn;
    soundBtn.textContent = soundOn ? '锣鼓声：开' : '锣鼓声：关';
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    if (soundOn) percussion.hit('gong');
  });

  // Allow user to puppet Xiang Zhuang's sword arm by dragging on the screen
  canvas.addEventListener('pointerdown', e => {
    const rect = canvas.getBoundingClientRect();
    pointerTarget = {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height
    };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (!pointerTarget) return;
    const rect = canvas.getBoundingClientRect();
    pointerTarget = {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height
    };
  });
  const endDrag = () => { pointerTarget = null; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  setAct(1);

  let lastTime = performance.now();

  function render(now) {
    requestAnimationFrame(render);
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    if (playing) {
      t += dt;
      // Drum beat during sword dance / protect acts
      if (soundOn && (actIndex === 1 || actIndex === 2)) {
        const beat = Math.floor(t * 2.2);
        if (beat !== lastBeat) {
          lastBeat = beat;
          percussion.hit(beat % 4 === 0 ? 'gong' : 'drum');
        }
      }
      // Auto-advance every 9 seconds
      if (t > 9 && !pointerTarget) {
        setAct((actIndex + 1) % ACTS.length);
      }
    }

    const W = canvas.width;
    const H = canvas.height;
    const floorY = H - 56;

    // 1. Warm backlit oiled-paper screen (宣纸油灯幕布)
    const flicker = 1 + Math.sin(now * 0.008) * 0.025 + Math.cos(now * 0.017) * 0.015;
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.46, 30, W * 0.5, H * 0.5, W * 0.62);
    bg.addColorStop(0, `rgba(255, 240, 200, ${0.98 * flicker})`);
    bg.addColorStop(0.55, 'rgba(236, 202, 142, 0.96)');
    bg.addColorStop(1, 'rgba(138, 90, 48, 0.98)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle paper fiber lines
    ctx.strokeStyle = 'rgba(120, 78, 36, 0.06)';
    ctx.lineWidth = 1;
    for (let y = 18; y < H; y += 22) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Top Han curtain valance silhouette (汉代帷幔)
    ctx.fillStyle = 'rgba(38, 22, 16, 0.92)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(W, 0);
    ctx.lineTo(W, 34);
    for (let i = 6; i >= 0; i--) {
      const cx = (i / 6) * W;
      const px = ((i - 0.5) / 6) * W;
      ctx.quadraticCurveTo(px, 54, cx - W / 6, 32);
    }
    ctx.closePath();
    ctx.fill();

    // Stage floor line
    ctx.fillStyle = 'rgba(42, 26, 18, 0.92)';
    ctx.fillRect(0, floorY + 4, W, H - floorY);

    // Banquet tables
    drawTable(ctx, W * 0.69, floorY + 2);
    drawTable(ctx, W * 0.85, floorY + 2);

    // 2. Compute puppet animations per act
    const wave = Math.sin(t * 3.4);
    const fastWave = Math.sin(t * 6.2);

    // Attendants (left)
    drawShadowPuppet(ctx, {
      x: W * 0.10, y: floorY, scale: 0.92, facing: 1,
      color: 'rgba(72, 62, 50, 0.86)', crown: 'none',
      armR: 0.25 + wave * 0.04, forearmR: -0.2, armL: 0.35,
      name: '仆从'
    });
    drawShadowPuppet(ctx, {
      x: W * 0.20, y: floorY, scale: 0.88, facing: 1,
      color: 'rgba(84, 68, 52, 0.86)', crown: 'cap',
      lean: 0.08, armR: 0.45, forearmR: -0.4, armL: 0.5,
      name: '仆从'
    });

    // Xiang Bo (项伯)
    const xbProtect = actIndex === 2;
    const xbX = xbProtect ? W * 0.44 + Math.sin(t * 2.5) * 14 : W * 0.33;
    drawShadowPuppet(ctx, {
      x: xbX, y: floorY, scale: 0.98, facing: 1,
      color: 'rgba(46, 78, 86, 0.9)', accent: 'rgba(218, 174, 96, 0.86)',
      kneeling: !xbProtect, crown: 'cap',
      lean: xbProtect ? 0.12 : 0.06,
      armR: xbProtect ? -1.45 + fastWave * 0.35 : -0.6 + wave * 0.1,
      forearmR: xbProtect ? -0.45 : -0.7,
      armL: xbProtect ? 0.9 : -0.5,
      hasSword: xbProtect,
      swordAngle: -0.45 + fastWave * 0.3,
      name: '项伯'
    });

    // Xiang Zhuang (项庄)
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
    drawShadowPuppet(ctx, {
      x: xzX, y: floorY, scale: 1.04, facing: 1,
      color: 'rgba(156, 38, 28, 0.92)', accent: 'rgba(232, 176, 84, 0.9)',
      kneeling: false, crown: 'warrior',
      lean: xzDancing ? 0.12 * wave : 0.04,
      armR: xzArmR, forearmR: -0.35,
      armL: xzDancing ? 1.15 - fastWave * 0.25 : 0.85,
      hasSword: true, swordAngle: xzSword,
      name: '项庄'
    });

    // Liu Bang (刘邦)
    drawShadowPuppet(ctx, {
      x: W * 0.69, y: floorY, scale: 0.98, facing: 1,
      color: 'rgba(116, 74, 38, 0.9)', accent: 'rgba(230, 182, 92, 0.88)',
      kneeling: true, crown: 'tall',
      lean: actIndex === 1 ? -0.08 : 0.06,
      armR: -0.75 + wave * 0.06, forearmR: -0.65,
      armL: -0.65, forearmL: -0.55,
      name: '刘邦'
    });

    // Xiang Yu (项羽)
    drawShadowPuppet(ctx, {
      x: W * 0.87, y: floorY, scale: 1.06, facing: -1,
      color: 'rgba(34, 30, 34, 0.93)', accent: 'rgba(204, 150, 68, 0.9)',
      kneeling: true, crown: 'warrior',
      armR: -0.35, forearmR: -0.25,
      armL: 0.35,
      hasSword: true, swordAngle: 1.25,
      name: '项羽'
    });

    // Subtle crimson wooden theater frame overlay
    ctx.strokeStyle = 'rgba(64, 24, 16, 0.95)';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, W - 10, H - 10);
  }

  requestAnimationFrame(render);
}
