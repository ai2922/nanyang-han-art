// 汉画皮影戏 · 许阿瞿的童戏与百戏
// 基于南阳市汉画馆镇馆之宝《许阿瞿画像石》真实拓片 11 组人物与器物抠像染色影偶

const AQ_ACTS = [
  {
    id: 'childplay',
    title: '第一幕 · 上层童戏',
    duration: 10.5,
    lampY: 0.30,
    caption: '上层左侧榻上端坐着五岁的许阿瞿，身后侍者手持「便面」轻摇打扇；右侧孩童逗鸟、牵引带轮鸟形「鸠车」奔跑嬉戏。（可横拖幕布或按方向键牵引鸠车）'
  },
  {
    id: 'baixi',
    title: '第二幕 · 下层百戏',
    duration: 13.0,
    lampY: 0.72,
    caption: '下层五位艺人合演汉代百戏：左起扣盘击节、飞剑跳丸腾空翻飞，居中舞者踏盘挥长袖，右侧二乐师抚瑟、吹排箫相和。'
  },
  {
    id: 'full',
    title: '第三幕 · 建宁三年',
    duration: 10.0,
    lampY: 0.50,
    caption: '「惟汉建宁，号政三年……年甫五岁，去离世荣。」左侧六列隶书铭文亮起，童戏与百戏同台合演，定格公元 170 年的深情。'
  }
];

// Sprite coordinates in ./media/puppets-aq.webp (extracted from aq-rubbing.webp)
const ATLAS = {
  fan_att:     { x: 10,   y: 10, w: 145, h: 183, split: 0.50 },
  xuaqu:       { x: 165,  y: 10, w: 258, h: 181, split: 0.52 },
  bird_kid:    { x: 433,  y: 10, w: 147, h: 185, split: 0.50 },
  pull_kid:    { x: 590,  y: 10, w: 168, h: 183, split: 0.50 },
  dovecart:    { x: 768,  y: 10, w: 70,  h: 55,  split: 1.00 },
  whip_kid:    { x: 848,  y: 10, w: 200, h: 176, split: 0.52 },
  striker:     { x: 1058, y: 10, w: 103, h: 258, split: 0.48 },
  juggler:     { x: 1171, y: 10, w: 252, h: 252, split: 0.52 },
  dancer:      { x: 1433, y: 10, w: 284, h: 291, split: 0.54 },
  se_player:   { x: 1727, y: 10, w: 256, h: 252, split: 0.50 },
  xiao_player: { x: 1993, y: 10, w: 151, h: 229, split: 0.50 }
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function makePaperGrain(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.strokeStyle = 'rgba(92, 54, 22, 0.045)';
  g.lineWidth = 1;
  for (let y = 2; y < h; y += 4) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(w, y);
    g.stroke();
  }
  for (let i = 0; i < 150; i++) {
    const fx = (i * 83) % w;
    const fy = (i * 59) % h;
    const fl = 12 + (i % 24);
    g.strokeStyle = i % 2 ? 'rgba(110, 66, 26, 0.05)' : 'rgba(255, 244, 214, 0.07)';
    g.beginPath();
    g.moveTo(fx, fy);
    g.lineTo(fx + fl, fy + ((i % 3) - 1));
    g.stroke();
  }
  return c;
}

// Multi-Instrument Han Ensemble: 盘鼓 (Drum) + 瑟 (Plucked Zither) + 排箫 (Panpipes)
function createHanEnsemble() {
  let ctx = null;
  // Warm D-pentatonic scale (D4 E4 F#4 A4 B4 D5 E5)
  const scale = [293.66, 329.63, 369.99, 440.00, 493.88, 587.33, 659.25];

  function ensure() {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function playStep(step, mode = 'full') {
    try {
      const ac = ensure();
      const now = ac.currentTime;
      const melody = [0, 2, 3, 5, 3, 2, 1, 3, 4, 5, 6, 3, 2, 1, 0, 2];
      const note = scale[melody[step % melody.length]];

      // 1. Plucked Se (瑟)
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note, now);
      gain.gain.setValueAtTime(0.095, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.65);
      osc.connect(gain).connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.68);

      // 2. Plate-Drum pulse (盘鼓) in Baixi & Full acts
      if ((mode === 'baixi' || mode === 'full') && step % 2 === 0) {
        const drm = ac.createOscillator();
        const dg = ac.createGain();
        drm.type = 'sine';
        drm.frequency.setValueAtTime(step % 4 === 0 ? 128 : 168, now);
        drm.frequency.exponentialRampToValueAtTime(52, now + 0.16);
        dg.gain.setValueAtTime(0.14, now);
        dg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        drm.connect(dg).connect(ac.destination);
        drm.start(now);
        drm.stop(now + 0.2);
      }

      // 3. Airy Panpipes (排箫) sustained harmonic on downbeats
      if ((mode === 'baixi' || mode === 'full') && step % 4 === 2) {
        const pipe = ac.createOscillator();
        const pg = ac.createGain();
        pipe.type = 'sine';
        pipe.frequency.setValueAtTime(note * 2, now);
        pg.gain.setValueAtTime(0.001, now);
        pg.gain.linearRampToValueAtTime(0.042, now + 0.12);
        pg.gain.exponentialRampToValueAtTime(0.0008, now + 0.78);
        pipe.connect(pg).connect(ac.destination);
        pipe.start(now);
        pipe.stop(now + 0.82);
      }
    } catch {}
  }

  return { playStep };
}

function drawPuppetSprite(ctx, sheet, spec, opts) {
  const {
    x, y,
    targetH = 110,
    bend = 0,
    tilt = 0,
    rodX = 0,
    alpha = 1,
    highlight = 0,
    label = '',
    labelY = 15
  } = opts;

  const scale = targetH / spec.h;
  const dw = spec.w * scale;
  const dh = targetH;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);

  // Subtle bamboo control rod
  if (spec.split < 0.99) {
    ctx.strokeStyle = 'rgba(46, 26, 12, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(rodX, -dh * 0.58);
    ctx.lineTo(rodX - 7, 26);
    ctx.stroke();
  }

  ctx.save();
  ctx.rotate(tilt);

  if (highlight > 0.01) {
    ctx.shadowColor = `rgba(255, 212, 124, ${0.45 * highlight})`;
    ctx.shadowBlur = 11;
  } else {
    ctx.shadowColor = 'rgba(64, 28, 10, 0.22)';
    ctx.shadowBlur = 4;
  }

  if (spec.split >= 0.99) {
    ctx.drawImage(sheet, spec.x, spec.y, spec.w, spec.h, -dw / 2, -dh, dw, dh);
  } else {
    const splitSrcY = Math.round(spec.h * spec.split);
    const splitDstH = splitSrcY * scale;
    const lowerSrcH = spec.h - splitSrcY;
    const lowerDstH = dh - splitDstH;
    const waistY = -lowerDstH;
    const ovSrc = 4;
    const ovDst = ovSrc * scale;

    ctx.drawImage(
      sheet,
      spec.x, spec.y + splitSrcY - ovSrc, spec.w, lowerSrcH + ovSrc,
      -dw / 2, waistY - ovDst, dw, lowerDstH + ovDst
    );

    ctx.save();
    ctx.translate(0, waistY);
    ctx.rotate(bend);
    ctx.drawImage(
      sheet,
      spec.x, spec.y, spec.w, splitSrcY + ovSrc,
      -dw / 2, -splitDstH, dw, splitDstH + ovDst
    );
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(0, -1, 2.0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 228, 162, 0.85)';
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();

  if (label) {
    ctx.shadowBlur = 0;
    ctx.font = '700 11.5px "Noto Serif CJK SC", "Songti SC", SimSun, serif';
    ctx.fillStyle = 'rgba(242, 218, 178, 0.88)';
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, labelY);
  }

  ctx.restore();
}

function drawInscriptionStele(ctx, H, glowAmount) {
  // Left carved epitaph stele (左侧六列 136 字隶书铭文区)
  const x = 14, y = 14, w = 136, h = H - 28;
  ctx.save();
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, 'rgba(38, 21, 13, 0.95)');
  grad.addColorStop(1, 'rgba(26, 14, 9, 0.97)');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  ctx.strokeStyle = `rgba(218, 168, 86, ${0.42 + glowAmount * 0.35})`;
  ctx.lineWidth = 1.3;
  ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);

  // Authentic 6-column right-to-left Han clerical excerpt
  const cols = [
    '惟汉建宁号政三年',
    '痛哉可哀许阿瞿身',
    '年甫五岁去离世荣',
    '遂就长夜不见日星',
    '永与家绝岂复望颜',
    '立起冢埽以快往人'
  ];

  ctx.font = '700 13.5px "Noto Serif CJK SC", "Songti SC", SimSun, serif';
  ctx.textAlign = 'center';
  if (glowAmount > 0.05) {
    ctx.shadowColor = `rgba(255, 214, 128, ${0.55 * glowAmount})`;
    ctx.shadowBlur = 8;
  }

  cols.forEach((col, ci) => {
    const cx = x + w - 20 - ci * 19.2;
    const colAlpha = 0.68 + glowAmount * 0.30;
    ctx.fillStyle = ci === 2
      ? `rgba(255, 226, 152, ${Math.min(1, colAlpha + 0.15)})` // Highlight "年甫五岁去离世荣"
      : `rgba(236, 206, 156, ${colAlpha})`;
    [...col].forEach((ch, ri) => {
      ctx.fillText(ch, cx, y + 48 + ri * 40);
    });
  });

  ctx.shadowBlur = 0;
  ctx.font = '400 10.5px "Noto Sans CJK SC", sans-serif';
  ctx.fillStyle = 'rgba(206, 172, 124, 0.75)';
  ctx.fillText('建宁三年铭文（节选）', x + w / 2, y + h - 16);
  ctx.restore();
}

export function initAqShadowPlay(container) {
  const canvas = container.querySelector('.shadow-canvas');
  const captionEl = container.querySelector('.shadow-caption');
  const playBtn = container.querySelector('[data-aq-play]');
  const soundBtn = container.querySelector('[data-aq-sound]');
  const replayBtn = container.querySelector('[data-stage-replay]');
  const actStatus = container.querySelector('.stage-act-status');
  const actButtons = [...container.querySelectorAll('[data-aq-act]')];

  const W = 960;
  const H = 440;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');

  const paperGrain = makePaperGrain(W, H);
  const ensemble = createHanEnsemble();

  const sheet = new Image();
  let sheetReady = false;
  sheet.onload = () => { sheetReady = true; };
  sheet.src = './media/puppets-aq.webp?v=han-1';

  let actIndex = 0;
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let autoAdvance = true;
  let finished = false;
  let onScreen = true;
  let soundOn = false;
  let t = 0;
  let lastBeat = -1;

  // Dove-cart spring state
  let cartOffset = 0;
  let cartPos = 0;
  let cartVel = 0;
  let wheelAngle = 0;
  let dragging = false;
  let keyboardCart = false;
  let lampY = AQ_ACTS[0].lampY;

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
    }, { threshold: 0.01 }).observe(canvas);
  }

  function syncPlayback() {
    if (!playBtn) return;
    playBtn.textContent = finished ? '重播演绎' : playing ? '暂停演绎' : '继续演绎';
    playBtn.setAttribute('aria-pressed', String(playing));
  }

  function setAct(idx) {
    actIndex = idx;
    keyboardCart = false;
    t = 0;
    lastBeat = -1;
    finished = false;
    if (captionEl) captionEl.textContent = AQ_ACTS[actIndex].caption;
    if (actStatus) actStatus.textContent = `${actIndex + 1} / ${AQ_ACTS.length} · ${AQ_ACTS[actIndex].title}`;
    actButtons.forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === actIndex)));
    if (soundOn) ensemble.playStep(idx * 2, AQ_ACTS[actIndex].id);
  }

  function replay() {
    autoAdvance = true;
    finished = false;
    playing = true;
    setAct(0);
    syncPlayback();
  }

  replayBtn?.addEventListener('click', replay);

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
    if (soundOn) ensemble.playStep(0, AQ_ACTS[actIndex].id);
  });

  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    keyboardCart = false;
    dragging = true;
    canvas.setPointerCapture(e.pointerId);
    const rect = canvas.getBoundingClientRect();
    cartOffset = clamp((((e.clientX - rect.left) / rect.width) - 0.72) * 240, -95, 70);
  });
  canvas.addEventListener('pointermove', e => {
    if (!dragging || !e.isPrimary) return;
    const rect = canvas.getBoundingClientRect();
    cartOffset = clamp((((e.clientX - rect.left) / rect.width) - 0.72) * 240, -95, 70);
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
    cartOffset = clamp(cartOffset + step * 18, -95, 70);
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
        const beat = Math.floor(t * 2.5);
        if (beat !== lastBeat) {
          lastBeat = beat;
          ensemble.playStep(beat, AQ_ACTS[actIndex].id);
        }
      }
      if (autoAdvance && t > AQ_ACTS[actIndex].duration && !dragging) {
        if (actIndex < AQ_ACTS.length - 1) setAct(actIndex + 1);
        else {
          finished = true;
          playing = false;
          syncPlayback();
        }
      }
    }

    lampY += (AQ_ACTS[actIndex].lampY - lampY) * Math.min(1, dt * 2.4);

    const stageLeft = 156;
    const midFloorY = 198;
    const botFloorY = H - 38;

    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Backlit warm oiled-paper screen
    const flicker = 1 + Math.sin(now * 0.007) * 0.02 + Math.cos(now * 0.017) * 0.012;
    const bg = ctx.createRadialGradient(W * 0.56, H * lampY, 24, W * 0.56, H * 0.5, W * 0.62);
    bg.addColorStop(0, `rgba(255, 246, 214, ${0.99 * flicker})`);
    bg.addColorStop(0.48, 'rgba(238, 196, 128, 0.97)');
    bg.addColorStop(0.85, 'rgba(150, 86, 36, 0.98)');
    bg.addColorStop(1, 'rgba(66, 30, 12, 0.99)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(paperGrain, 0, 0);

    // Top Han curtain valance across the upper register
    ctx.fillStyle = 'rgba(34, 18, 11, 0.94)';
    ctx.beginPath();
    ctx.moveTo(stageLeft, 0);
    ctx.lineTo(W, 0);
    ctx.lineTo(W, 26);
    for (let i = 6; i >= 1; i--) {
      const x1 = stageLeft + ((i - 1) / 6) * (W - stageLeft);
      const xm = stageLeft + ((i - 0.5) / 6) * (W - stageLeft);
      ctx.quadraticCurveTo(xm, 40, x1, 26);
    }
    ctx.closePath();
    ctx.fill();

    // Two-register wooden stage beams (复刻画像石上层/下层横栏)
    ctx.fillStyle = 'rgba(40, 22, 13, 0.95)';
    ctx.fillRect(stageLeft, midFloorY, W - stageLeft, 24);
    ctx.fillRect(stageLeft, botFloorY, W - stageLeft, H - botFloorY);

    ctx.strokeStyle = 'rgba(214, 164, 84, 0.50)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(stageLeft, midFloorY + 1);
    ctx.lineTo(W - 14, midFloorY + 1);
    ctx.moveTo(stageLeft, botFloorY + 1);
    ctx.lineTo(W - 14, botFloorY + 1);
    ctx.stroke();

    // Left 6-column Han inscription stele
    const inscGlow = actIndex === 2 ? 0.55 + Math.sin(t * 2.2) * 0.25 : 0.12;
    drawInscriptionStele(ctx, H, inscGlow);

    if (!sheetReady) {
      ctx.font = '700 16px "Noto Serif CJK SC", serif';
      ctx.fillStyle = 'rgba(72, 38, 18, 0.85)';
      ctx.textAlign = 'center';
      ctx.fillText('正在装设皮影戏台…', (stageLeft + W) / 2, H / 2);
      ctx.restore();
      return;
    }

    // ==================== UPPER REGISTER: 上层童戏 ====================
    const upperAlpha = actIndex === 1 ? 0.36 : 1.0;

    // Dove-cart smooth spring motion
    const targetCart = (dragging || keyboardCart) ? cartOffset : Math.sin(t * 1.15) * 44;
    const prevCart = cartPos;
    cartVel += ((targetCart - cartPos) * 34 - cartVel * 9.5) * dt;
    cartPos += cartVel * dt;
    wheelAngle += (cartPos - prevCart) * 0.085;

    // (1) Fan-bearing attendant (执便面侍者) + Xu Aqu on couch (许阿瞿坐榻)
    const fanWave = Math.sin(t * 3.6);
    drawPuppetSprite(ctx, sheet, ATLAS.fan_att, {
      x: 222, y: midFloorY + 1, targetH: 124,
      bend: 0.05 + fanWave * 0.07,
      alpha: upperAlpha,
      label: '执便面侍者'
    });

    drawPuppetSprite(ctx, sheet, ATLAS.xuaqu, {
      x: 344, y: midFloorY + 2, targetH: 122,
      bend: Math.sin(t * 1.8) * 0.025,
      alpha: upperAlpha,
      highlight: actIndex !== 1 ? 0.45 : 0,
      label: '榻上许阿瞿'
    });

    // (2) Child teasing pet bird (逗鸟童)
    const birdHop = Math.abs(Math.sin(t * 4.8));
    drawPuppetSprite(ctx, sheet, ATLAS.bird_kid, {
      x: 505, y: midFloorY + 1 - birdHop * 2, targetH: 124,
      bend: -0.04 + Math.sin(t * 3.1) * 0.07,
      alpha: upperAlpha,
      label: '逗鸟童'
    });

    // (3) Dove-cart trio: pulling child + bronze-wheeled dove cart + whip child
    const pullX = 656 + cartPos;
    const cartX = 758 + cartPos;
    const whipX = 846 + cartPos * 0.88;
    const stride = Math.sin(t * 5.2 + cartPos * 0.08);

    // Braided hemp pull-cord connecting child's hand to the dove cart's chest ring!
    ctx.save();
    ctx.globalAlpha = upperAlpha;
    ctx.strokeStyle = 'rgba(58, 32, 14, 0.82)';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(pullX + 46, midFloorY - 40);
    ctx.quadraticCurveTo((pullX + 46 + cartX - 24) * 0.5, midFloorY - 22 + Math.abs(stride) * 3, cartX - 22, midFloorY - 22);
    ctx.stroke();
    ctx.restore();

    drawPuppetSprite(ctx, sheet, ATLAS.pull_kid, {
      x: pullX, y: midFloorY + 1 - Math.abs(stride) * 3.5, targetH: 124,
      bend: -0.05 + stride * 0.06,
      tilt: clamp(cartVel * 0.0008, -0.08, 0.08),
      alpha: upperAlpha,
      highlight: dragging || keyboardCart ? 0.6 : 0,
      label: '牵鸠车童'
    });

    drawPuppetSprite(ctx, sheet, ATLAS.dovecart, {
      x: cartX, y: midFloorY + 1, targetH: 42,
      alpha: upperAlpha,
      highlight: actIndex === 0 || dragging ? 0.55 : 0,
      label: '鸠车'
    });

    // Spoked bronze wheel rotating underneath the dove cart!
    ctx.save();
    ctx.globalAlpha = upperAlpha;
    ctx.translate(cartX - 2, midFloorY - 11);
    ctx.rotate(wheelAngle);
    ctx.strokeStyle = 'rgba(246, 204, 118, 0.92)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * -9, Math.sin(a) * -9);
      ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 9);
      ctx.stroke();
    }
    ctx.restore();

    drawPuppetSprite(ctx, sheet, ATLAS.whip_kid, {
      x: whipX, y: midFloorY + 1 - Math.abs(Math.cos(t * 5.2)) * 3, targetH: 120,
      bend: 0.04 - stride * 0.06,
      alpha: upperAlpha,
      label: '举鞭童'
    });

    // ==================== LOWER REGISTER: 下层五位百戏艺人 ====================
    const lowerAlpha = actIndex === 0 ? 0.36 : 1.0;
    const beatPulse = Math.sin(t * 5.0);

    // (1) Far-left Plate/Drum Striker (扣盘击节)
    drawPuppetSprite(ctx, sheet, ATLAS.striker, {
      x: 205, y: botFloorY + 1, targetH: 144,
      bend: 0.04 + Math.max(0, beatPulse) * 0.08,
      alpha: lowerAlpha,
      label: '击盘'
    });

    // (2) Sword & Ball Juggler (飞剑跳丸) + Live Airborne Sword & Balls!
    const jugX = 334;
    drawPuppetSprite(ctx, sheet, ATLAS.juggler, {
      x: jugX, y: botFloorY + 2, targetH: 146,
      bend: Math.sin(t * 2.5) * 0.07,
      alpha: lowerAlpha,
      highlight: actIndex === 1 ? 0.4 : 0,
      label: '飞剑跳丸'
    });

    // Animated airborne juggling balls & spinning short sword (还原石刻空中一剑四丸!)
    ctx.save();
    ctx.globalAlpha = lowerAlpha;
    ctx.shadowColor = 'rgba(255, 226, 148, 0.75)';
    ctx.shadowBlur = 7;
    for (let i = 0; i < 4; i++) {
      const ph = (t * 2.1 + i * (Math.PI / 2)) % (Math.PI * 2);
      const bx = jugX + 4 + Math.cos(ph) * 34;
      const by = botFloorY - 126 - Math.abs(Math.sin(ph)) * 36;
      ctx.fillStyle = 'rgba(248, 204, 112, 0.95)';
      ctx.beginPath();
      ctx.arc(bx, by, 4.0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Spinning short dagger at apex of the juggling arc
    const swordPh = t * 3.6;
    const sx = jugX + 6 + Math.sin(t * 2.1) * 12;
    const sy = botFloorY - 152 - Math.abs(Math.cos(t * 2.1)) * 16;
    ctx.translate(sx, sy);
    ctx.rotate(swordPh);
    ctx.fillStyle = 'rgba(242, 246, 250, 0.94)';
    ctx.fillRect(-13, -1.8, 26, 3.6);
    ctx.fillStyle = 'rgba(222, 168, 76, 0.95)';
    ctx.fillRect(-15, -4.5, 3, 9);
    ctx.restore();

    // (3) Center Plate-and-Drum Dancer (盘鼓舞 — 踏盘腾跃挥袖!)
    const danceHop = Math.abs(Math.sin(t * 4.4));
    const danceSway = Math.sin(t * 2.2);
    drawPuppetSprite(ctx, sheet, ATLAS.dancer, {
      x: 520 + danceSway * 10,
      y: botFloorY + 2 - danceHop * 7,
      targetH: 164,
      bend: danceSway * 0.13,
      tilt: danceSway * 0.04,
      alpha: lowerAlpha,
      highlight: actIndex === 1 ? 0.55 : 0.2,
      label: '盘鼓舞'
    });

    // (4) Se Zither Musician (鼓瑟)
    drawPuppetSprite(ctx, sheet, ATLAS.se_player, {
      x: 716, y: botFloorY + 2, targetH: 144,
      bend: 0.03 + Math.sin(t * 4.2) * 0.045,
      alpha: lowerAlpha,
      label: '鼓瑟'
    });

    // (5) Panpipes Musician (吹排箫) + subtle golden breath notes
    drawPuppetSprite(ctx, sheet, ATLAS.xiao_player, {
      x: 866, y: botFloorY + 2, targetH: 134,
      bend: Math.sin(t * 2.0 + 1.2) * 0.035,
      alpha: lowerAlpha,
      label: '吹排箫'
    });

    if (actIndex !== 0 && playing) {
      ctx.save();
      const noteRise = (t * 22) % 36;
      ctx.globalAlpha = lowerAlpha * (1 - noteRise / 36) * 0.55;
      ctx.strokeStyle = 'rgba(255, 232, 168, 0.9)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(842 - noteRise * 0.3, botFloorY - 102 - noteRise, 4 + noteRise * 0.12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Outer crimson carved wooden theater frame
    ctx.strokeStyle = 'rgba(48, 20, 12, 0.96)';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, W - 10, H - 10);

    ctx.restore();
  }

  requestAnimationFrame(render);
}
