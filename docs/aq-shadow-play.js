// 汉画皮影戏 · 许阿瞿画像石（Two-Register Han Shadow Puppet Theater: 童戏 + 百戏）

const AQ_ACTS = [
  {
    id: 'childplay',
    title: '第一幕 · 上层童戏',
    caption: '榻上五岁的许阿瞿静坐观戏，侍者轻摇便面；右侧孩童牵绳拉动带轮鸟形「鸠车」，童趣盎然。'
  },
  {
    id: 'baixi',
    title: '第二幕 · 下层百戏',
    caption: '下层五位艺人合演汉代百戏：飞剑跳丸腾空翻飞，舞者踩盘挥袖，右侧乐师抚瑟吹排箫伴奏。'
  },
  {
    id: 'full',
    title: '第三幕 · 建宁三年',
    caption: '「惟汉建宁三年……年甫五岁，去离世荣。」童戏与百戏同台合演，将公元 170 年的温情定格石上。'
  }
];

function drawChildPuppet(ctx, x, y, opts = {}) {
  const { scale = 1, facing = 1, color = 'rgba(162, 54, 34, 0.84)', accent = 'rgba(232, 178, 86, 0.88)', armR = -0.4, armL = 0.4, walk = 0, name = '' } = opts;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing * scale, scale);
  const stroke = 'rgba(24, 13, 8, 0.92)';

  ctx.shadowColor = 'rgba(255, 148, 42, 0.3)';
  ctx.shadowBlur = 5;

  // Legs
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-4, -18);
  ctx.lineTo(-8 - walk * 8, 2);
  ctx.moveTo(4, -18);
  ctx.lineTo(8 + walk * 8, 2);
  ctx.stroke();

  // Tunic
  ctx.beginPath();
  ctx.moveTo(-11, -46);
  ctx.lineTo(11, -46);
  ctx.lineTo(15, -16);
  ctx.lineTo(-15, -16);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Filigree belt
  ctx.fillStyle = accent;
  ctx.fillRect(-13, -24, 26, 4.5);

  // Arms
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(4, -40);
  ctx.lineTo(4 + Math.sin(armR) * 20, -40 + Math.cos(armR) * 20);
  ctx.moveTo(-4, -40);
  ctx.lineTo(-4 + Math.sin(armL) * 18, -40 + Math.cos(armL) * 18);
  ctx.stroke();

  // Head with child topknot (总角)
  ctx.beginPath();
  ctx.arc(1, -56, 8.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(246, 206, 146, 0.92)';
  ctx.fill();
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = stroke;
  ctx.stroke();
  ctx.fillStyle = stroke;
  ctx.beginPath();
  ctx.arc(4, -57, 1.4, 0, Math.PI * 2);
  ctx.fill();
  // Two cute child hair buns
  ctx.beginPath();
  ctx.arc(-4, -64, 3.5, 0, Math.PI * 2);
  ctx.arc(3, -65, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 0;
  if (name) {
    ctx.scale(facing, 1);
    ctx.font = '700 12px "Noto Serif CJK SC", serif';
    ctx.fillStyle = 'rgba(54, 30, 16, 0.9)';
    ctx.textAlign = 'center';
    ctx.fillText(name, 0, 16);
  }
  ctx.restore();
}

// Bird-shaped wheeled toy (东汉鸠车)
function drawDoveCart(ctx, x, y, wheelAngle) {
  ctx.save();
  ctx.translate(x, y);
  const stroke = 'rgba(24, 13, 8, 0.92)';

  // Bird body
  ctx.fillStyle = 'rgba(54, 118, 108, 0.88)';
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, -14, 16, 9, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Head & beak
  ctx.beginPath();
  ctx.arc(-14, -22, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-19, -23);
  ctx.lineTo(-25, -21);
  ctx.lineTo(-19, -19);
  ctx.closePath();
  ctx.fillStyle = 'rgba(232, 178, 86, 0.92)';
  ctx.fill();
  // Tail
  ctx.fillStyle = 'rgba(54, 118, 108, 0.88)';
  ctx.beginPath();
  ctx.moveTo(13, -15);
  ctx.lineTo(25, -22);
  ctx.lineTo(22, -11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Spoked bronze wheel
  ctx.save();
  ctx.translate(0, -4);
  ctx.rotate(wheelAngle);
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(218, 164, 72, 0.95)';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * -8, Math.sin(a) * -8);
    ctx.lineTo(Math.cos(a) * 8, Math.sin(a) * 8);
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

function createHanMusic() {
  let ctx = null;
  // Pentatonic Han scale (宫商角徵羽)
  const notes = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3];
  function pluck(idx = 0) {
    try {
      ctx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(notes[idx % notes.length], now);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.6);
    } catch {}
  }
  return { pluck };
}

export function initAqShadowPlay(container) {
  const canvas = container.querySelector('.shadow-canvas');
  const captionEl = container.querySelector('.shadow-caption');
  const playBtn = container.querySelector('[data-aq-play]');
  const soundBtn = container.querySelector('[data-aq-sound]');
  const actButtons = [...container.querySelectorAll('[data-aq-act]')];

  const ctx = canvas.getContext('2d');
  const music = createHanMusic();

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
  let cartOffset = 0;
  let dragging = false;
  let keyboardCart = false;

  function setAct(idx) {
    actIndex = idx;
    keyboardCart = false;
    t = 0;
    lastBeat = -1;
    captionEl.textContent = AQ_ACTS[actIndex].caption;
    actStatus.textContent = (actIndex + 1) + ' / ' + AQ_ACTS.length + ' · ' + AQ_ACTS[actIndex].title;
    finished = false;
    actButtons.forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === actIndex)));
    if (soundOn) music.pluck(idx * 2);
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
    soundBtn.textContent = soundOn ? '汉乐伴奏：开' : '汉乐伴奏：关';
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    if (soundOn) music.pluck(0);
  });

  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    keyboardCart = false;
    dragging = true;
    canvas.setPointerCapture(e.pointerId);
    const rect = canvas.getBoundingClientRect();
    cartOffset = (((e.clientX - rect.left) / rect.width) - 0.65) * 180;
  });
  canvas.addEventListener('pointermove', e => {
    if (!dragging || !e.isPrimary) return;
    const rect = canvas.getBoundingClientRect();
    cartOffset = Math.max(-110, Math.min(110, (((e.clientX - rect.left) / rect.width) - 0.65) * 220));
  });
  const endDrag = () => { dragging = false; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('lostpointercapture', endDrag);
  canvas.addEventListener('blur', endDrag);
  canvas.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const step = event.key === 'ArrowRight' ? 1 : -1;
    keyboardCart = true;
    cartOffset = Math.max(-110, Math.min(110, cartOffset + step * 16));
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
      if (soundOn) {
        const beat = Math.floor(t * 2.4);
        if (beat !== lastBeat) {
          lastBeat = beat;
          music.pluck([0, 2, 3, 4, 3, 2, 1, 0][beat % 8]);
        }
      }
      if (autoAdvance && t > [10, 13, 9][actIndex] && !dragging) {
        if (actIndex < AQ_ACTS.length - 1) setAct(actIndex + 1);
        else {
          finished = true;
          playing = false;
          syncPlayback();
        }
      }
    }

    const W = canvas.width;
    const H = canvas.height;
    const midY = H * 0.50;
    const botY = H - 36;

    // Warm backlit screen
    const flicker = 1 + Math.sin(t * 1000 * 0.008) * 0.02;
    const bg = ctx.createRadialGradient(W * 0.55, H * 0.5, 30, W * 0.55, H * 0.5, W * 0.62);
    bg.addColorStop(0, `rgba(255, 244, 210, ${0.98 * flicker})`);
    bg.addColorStop(0.55, 'rgba(232, 188, 120, 0.96)');
    bg.addColorStop(1, 'rgba(92, 46, 20, 0.98)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Left inscription column panel (左侧六列铭文意象)
    ctx.fillStyle = 'rgba(42, 24, 16, 0.88)';
    ctx.fillRect(14, 14, 134, H - 28);
    ctx.strokeStyle = 'rgba(218, 166, 82, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(20, 20, 122, H - 40);

    const cols = ['惟汉建宁', '号政三年', '许阿瞿身', '年甫五岁', '去离世荣'];
    ctx.font = '700 15px "Noto Serif CJK SC", "Songti SC", serif';
    ctx.fillStyle = 'rgba(246, 216, 158, 0.88)';
    ctx.textAlign = 'center';
    cols.forEach((col, ci) => {
      const cx = 122 - ci * 22;
      [...col].forEach((ch, ri) => {
        ctx.fillText(ch, cx, 58 + ri * 28);
      });
    });

    // Horizontal divider between upper (童戏) and lower (百戏) registers
    ctx.fillStyle = 'rgba(46, 26, 16, 0.9)';
    ctx.fillRect(154, midY - 4, W - 168, 8);
    ctx.fillRect(154, botY, W - 168, 14);

    // === UPPER REGISTER: 童戏 ===
    const upperAlpha = actIndex === 1 ? 0.35 : 1;
    ctx.save();
    ctx.globalAlpha = upperAlpha;

    // Couch (榻) & Xu Aqu sitting
    ctx.fillStyle = 'rgba(108, 38, 24, 0.88)';
    ctx.fillRect(220, midY - 26, 118, 22);
    drawChildPuppet(ctx, 290, midY - 24, {
      scale: 0.95, facing: 1, color: 'rgba(166, 44, 30, 0.88)',
      armR: -0.6 + Math.sin(t * 2) * 0.08, name: '许阿瞿'
    });
    // Attendant waving fan (执便面侍者)
    drawChildPuppet(ctx, 232, midY - 24, {
      scale: 1.05, facing: 1, color: 'rgba(56, 74, 82, 0.86)',
      armR: -1.4 + Math.sin(t * 4.5) * 0.32
    });
    // Fan
    ctx.save();
    ctx.translate(254, midY - 76);
    ctx.rotate(Math.sin(t * 4.5) * 0.35);
    ctx.fillStyle = 'rgba(230, 182, 92, 0.85)';
    ctx.beginPath();
    ctx.ellipse(10, -8, 14, 10, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Children playing with Dove Cart (牵鸠车童戏)
    const walkX = dragging || keyboardCart ? cartOffset : Math.sin(t * 1.4) * 58;
    const childX = 560 + walkX;
    const cartX = childX + 54;
    const walkCycle = Math.sin(t * 6);

    // Pull rope
    ctx.strokeStyle = 'rgba(64, 38, 20, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(childX + 12, midY - 38);
    ctx.lineTo(cartX - 20, midY - 22);
    ctx.stroke();

    drawChildPuppet(ctx, childX, midY - 6, {
      scale: 0.92, facing: -1, color: 'rgba(136, 78, 36, 0.86)',
      walk: walkCycle, armR: -0.8, name: '牵鸠车童'
    });
    drawDoveCart(ctx, cartX, midY - 4, -t * 3.2 - walkX * 0.08);
    drawChildPuppet(ctx, cartX + 68, midY - 6, {
      scale: 0.88, facing: -1, color: 'rgba(48, 86, 92, 0.86)',
      walk: -walkCycle, armR: -1.2 + Math.sin(t * 5) * 0.25
    });
    ctx.restore();

    // === LOWER REGISTER: 百戏 ===
    const lowerAlpha = actIndex === 0 ? 0.35 : 1;
    ctx.save();
    ctx.globalAlpha = lowerAlpha;

    // 1. Plate/Drum Striker (击盘)
    const strikeX = 225;
    ctx.fillStyle = 'rgba(218, 166, 76, 0.9)';
    ctx.beginPath();
    ctx.ellipse(strikeX + 26, botY - 14, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    drawChildPuppet(ctx, strikeX, botY - 2, {
      scale: 0.96, facing: 1, color: 'rgba(98, 66, 44, 0.88)',
      armR: -0.9 + Math.sin(t * 7.5) * 0.35,
      armL: -0.5,
      name: '击盘'
    });

    // 2. Juggler (飞剑跳丸)
    const jugX = 360;
    drawChildPuppet(ctx, jugX, botY - 2, {
      scale: 1.0, facing: 1, color: 'rgba(154, 42, 28, 0.88)',
      armR: -2.1 + Math.sin(t * 6) * 0.45,
      armL: -1.8 - Math.sin(t * 6) * 0.45,
      name: '飞剑跳丸'
    });
    for (let i = 0; i < 4; i++) {
      const ph = (t * 2.4 + i * 1.57) % (Math.PI * 2);
      const bx = jugX + Math.cos(ph) * 32;
      const by = botY - 88 - Math.abs(Math.sin(ph)) * 50;
      ctx.fillStyle = i === 0 ? 'rgba(240, 246, 250, 0.92)' : 'rgba(232, 178, 82, 0.92)';
      ctx.beginPath();
      ctx.arc(bx, by, i === 0 ? 5.5 : 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Plate-and-Drum Dancer (盘鼓舞)
    const danceX = 520;
    ctx.fillStyle = 'rgba(218, 166, 76, 0.9)';
    for (const dx of [-24, 0, 24]) {
      ctx.beginPath();
      ctx.ellipse(danceX + dx, botY - 4, 12, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    drawChildPuppet(ctx, danceX + Math.sin(t * 3.2) * 14, botY - 12 - Math.abs(Math.sin(t * 6.4)) * 10, {
      scale: 1.04, facing: 1, color: 'rgba(178, 48, 34, 0.88)',
      armR: -2.2 + Math.sin(t * 5) * 0.5,
      armL: 1.4 - Math.sin(t * 5) * 0.5,
      name: '盘鼓舞'
    });

    // 4. Se Zither Player (鼓瑟)
    drawChildPuppet(ctx, 700, botY - 2, {
      scale: 0.96, facing: -1, color: 'rgba(52, 82, 88, 0.88)',
      armR: -0.7 + Math.sin(t * 7) * 0.15, name: '鼓瑟'
    });
    ctx.fillStyle = 'rgba(116, 42, 24, 0.9)';
    ctx.fillRect(646, botY - 22, 48, 8);

    // 5. Panpipes Player (吹排箫)
    drawChildPuppet(ctx, 820, botY - 2, {
      scale: 0.96, facing: -1, color: 'rgba(118, 76, 36, 0.88)',
      armR: -1.4 + Math.sin(t * 3) * 0.1, name: '吹排箫'
    });
    ctx.restore();

    // Crimson wooden frame
    ctx.strokeStyle = 'rgba(58, 22, 14, 0.96)';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, W - 10, H - 10);
  }

  requestAnimationFrame(render);
}
