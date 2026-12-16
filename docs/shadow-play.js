// 汉画皮影戏 · 幕布演绎鸿门宴
// 基于南阳市汉画馆藏《鸿门宴》真实拓片抠像染色影偶 + 腰节铆钉联动 + 油灯宣纸幕布

const ACTS = [
  {
    id: 'banquet',
    title: '第一幕 · 鸿门设宴',
    duration: 9.5,
    lampX: 0.62,
    caption: '「沛公旦日从百余骑来见项王，至鸿门，谢曰……」项羽按剑端坐，刘邦戴高冠拱手谢罪；席间玉玦三举，杀机暗伏。'
  },
  {
    id: 'sword',
    title: '第二幕 · 项庄舞剑',
    duration: 12.0,
    lampX: 0.52,
    caption: '「军中无以为乐，请以剑舞。」项庄拔剑入席，广袖翻飞、剑锋步步逼向沛公！（可拖动幕布或按左右方向键亲自操偶）'
  },
  {
    id: 'protect',
    title: '第三幕 · 项伯护主',
    duration: 11.0,
    lampX: 0.56,
    caption: '「项伯亦拔剑起舞，常以身翼蔽沛公，庄不得击。」项伯跃身挡在刘邦席前，双剑交错、金石铮鸣。'
  },
  {
    id: 'freeze',
    title: '第四幕 · 定格石上',
    duration: 8.5,
    lampX: 0.50,
    caption: '千载楚汉风云，凝于南阳一石。六位人物复归画像石原刻位置，与上方原石、拓片遥相印证。'
  }
];

// Sprite coordinates in ./media/puppets-feast.webp (generated from feast-rubbing.webp)
const ATLAS = {
  att1:        { x: 10,   y: 10, w: 102, h: 217, split: 0.50 },
  att2:        { x: 122,  y: 10, w: 140, h: 240, split: 0.52 },
  xiangbo:     { x: 272,  y: 10, w: 213, h: 236, split: 0.54 },
  xiangzhuang: { x: 495,  y: 10, w: 273, h: 254, split: 0.51 },
  liubang:     { x: 778,  y: 10, w: 276, h: 241, split: 0.55 },
  xiangyu:     { x: 1064, y: 10, w: 238, h: 231, split: 0.54 }
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function makePaperGrain(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  // Subtle mulberry-paper & woven cotton screen fibers
  g.fillStyle = '#00000000';
  g.clearRect(0, 0, w, h);
  g.strokeStyle = 'rgba(92, 54, 22, 0.045)';
  g.lineWidth = 1;
  for (let y = 2; y < h; y += 4) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(w, y);
    g.stroke();
  }
  for (let i = 0; i < 160; i++) {
    const fx = (i * 73) % w;
    const fy = (i * 47) % h;
    const fl = 14 + (i % 26);
    g.strokeStyle = i % 2 ? 'rgba(110, 66, 26, 0.05)' : 'rgba(255, 244, 214, 0.07)';
    g.beginPath();
    g.moveTo(fx, fy);
    g.quadraticCurveTo(fx + fl * 0.5, fy + ((i % 5) - 2), fx + fl, fy + 1);
    g.stroke();
  }
  return c;
}

// Layered Web Audio Han Opera Percussion (堂鼓 + 铜锣 + 拍板 + 金石剑鸣)
function createPercussion() {
  let ctx = null;
  let noiseBuf = null;

  function ensure() {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return ctx;
  }

  function hit(type = 'drum') {
    try {
      const ac = ensure();
      const now = ac.currentTime;
      if (type === 'gong') {
        for (const [freq, ratio, dur] of [[174, 0.11, 1.25], [263, 0.055, 0.95], [348, 0.03, 0.7]]) {
          const osc = ac.createOscillator();
          const gain = ac.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq * 1.03, now);
          osc.frequency.exponentialRampToValueAtTime(freq * 0.96, now + dur);
          gain.gain.setValueAtTime(ratio, now);
          gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
          osc.connect(gain).connect(ac.destination);
          osc.start(now);
          osc.stop(now + dur + 0.05);
        }
      } else if (type === 'clash') {
        for (const [freq, amp] of [[1180, 0.07], [1760, 0.05], [2420, 0.03]]) {
          const osc = ac.createOscillator();
          const gain = ac.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now);
          osc.frequency.exponentialRampToValueAtTime(freq * 0.985, now + 0.35);
          gain.gain.setValueAtTime(amp, now);
          gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.38);
          osc.connect(gain).connect(ac.destination);
          osc.start(now);
          osc.stop(now + 0.4);
        }
      } else if (type === 'clack') {
        const src = ac.createBufferSource();
        src.buffer = noiseBuf;
        const bp = ac.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1450;
        bp.Q.value = 5.5;
        const gain = ac.createGain();
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
        src.connect(bp).connect(gain).connect(ac.destination);
        src.start(now);
        src.stop(now + 0.08);
      } else {
        // Tanggu (堂鼓) deep membrane thump + slap
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(142, now);
        osc.frequency.exponentialRampToValueAtTime(49, now + 0.19);
        gain.gain.setValueAtTime(0.22, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(gain).connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.24);
      }
    } catch {}
  }
  return { hit };
}

// Draw a real Han rubbing leather puppet with articulated waist pivot, backstage diffuse shadow, and bamboo rods
function drawArticulatedPuppet(ctx, sheet, spec, opts) {
  const {
    x, y,
    targetH = 190,
    bend = 0,          // Upper-torso waist pivot rotation (radians)
    baseTilt = 0,      // Whole-body lean
    flipX = 1,
    screenDepth = 0,   // Distance from cotton screen (0 = pressed tight, >0 = slightly blurred/offset shadow)
    rodHand = null,    // Optional [rx, ry] in local normalized coords for second bamboo control rod
    rodSwing = 0,
    highlight = 0,     // Subtle warm rim glow for active character
    label = '',
    sublabel = ''
  } = opts;

  const scale = targetH / spec.h;
  const dw = spec.w * scale;
  const dh = targetH;
  const splitSrcY = Math.round(spec.h * spec.split);
  const splitDstH = splitSrcY * scale;
  const lowerSrcH = spec.h - splitSrcY;
  const lowerDstH = dh - splitDstH;

  ctx.save();
  ctx.translate(x, y);

  // 1. Bamboo control rods behind the puppet (传统皮影竹影签)
  const waistY = -lowerDstH;
  ctx.save();
  ctx.strokeStyle = 'rgba(46, 26, 12, 0.34)';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(flipX * 4, waistY - splitDstH * 0.42);
  ctx.lineTo(flipX * (-12 + rodSwing * 8), 54);
  if (rodHand) {
    const hx = flipX * (rodHand[0] - 0.5) * dw;
    const hy = -dh + rodHand[1] * dh;
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx + flipX * (16 + rodSwing * 14), 56);
  }
  ctx.stroke();
  ctx.restore();

  // 2. Puppet body (with optional backlit depth halo when moving away from screen)
  ctx.save();
  ctx.scale(flipX, 1);
  ctx.rotate(baseTilt);

  if (highlight > 0.01 || screenDepth > 0.01) {
    ctx.shadowColor = highlight > 0.01
      ? `rgba(255, 206, 112, ${0.45 * highlight})`
      : `rgba(54, 24, 8, ${0.28 + screenDepth * 0.25})`;
    ctx.shadowBlur = highlight > 0.01 ? 14 : 4 + screenDepth * 10;
    ctx.shadowOffsetX = screenDepth * 5;
    ctx.shadowOffsetY = screenDepth * 3;
  }

  // Lower half (skirt / kneeling legs anchored to mat)
  // Overlap by 3px at waist seam so bending never shows a gap
  const seamOverlapSrc = 4;
  const seamOverlapDst = seamOverlapSrc * scale;
  ctx.drawImage(
    sheet,
    spec.x, spec.y + splitSrcY - seamOverlapSrc, spec.w, lowerSrcH + seamOverlapSrc,
    -dw / 2, waistY - seamOverlapDst, dw, lowerDstH + seamOverlapDst
  );

  // Upper half (torso + head + wide sleeves + weapon) pivoting around waist rivet!
  ctx.save();
  ctx.translate(0, waistY);
  ctx.rotate(bend);
  ctx.drawImage(
    sheet,
    spec.x, spec.y, spec.w, splitSrcY + seamOverlapSrc,
    -dw / 2, -splitDstH, dw, splitDstH + seamOverlapDst
  );

  // Authentic brass waist rivet (腰节铜铆钉)
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(0, -2, 2.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 228, 162, 0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(38, 18, 8, 0.85)';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.restore(); // end upper half

  ctx.restore(); // end flip/baseTilt

  // 3. Traditional nameplate on the wooden stage apron below floor
  if (label) {
    ctx.font = '700 13px "Noto Serif CJK SC", "Songti SC", SimSun, serif';
    ctx.fillStyle = highlight > 0.2 ? '#ffe4a8' : 'rgba(238, 214, 174, 0.86)';
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, 22);
    if (sublabel) {
      ctx.font = '400 10.5px "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = 'rgba(206, 176, 132, 0.72)';
      ctx.fillText(sublabel, 0, 36);
    }
  }

  ctx.restore();
}

// Translucent Han Jade Jue ring (范增举玉玦意象)
function drawJadeJue(ctx, x, y, pulse, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  const r = 22 + pulse * 2.5;
  ctx.shadowColor = 'rgba(196, 232, 188, 0.65)';
  ctx.shadowBlur = 14;
  ctx.strokeStyle = 'rgba(134, 176, 132, 0.88)';
  ctx.lineWidth = 9;
  ctx.lineCap = 'butt';
  // C-shaped jade ring with slit opening on the right
  ctx.beginPath();
  ctx.arc(0, 0, r, 0.34, Math.PI * 2 - 0.34);
  ctx.stroke();

  // Inner carved scroll accent
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(236, 246, 222, 0.75)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0.4, Math.PI * 2 - 0.4);
  ctx.stroke();

  ctx.font = '700 11px "Noto Serif CJK SC", serif';
  ctx.fillStyle = 'rgba(72, 42, 20, 0.86)';
  ctx.textAlign = 'center';
  ctx.fillText('举玦示意', 0, r + 18);
  ctx.restore();
}

// Protective bronze sword & sweeping sword-arc effects
function drawBronzeSword(ctx, x, y, angle, length = 78, glow = 0.4) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // Red silk tassel
  ctx.strokeStyle = 'rgba(188, 38, 24, 0.86)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.quadraticCurveTo(-22, 10 + Math.sin(angle * 3) * 6, -30, 18);
  ctx.stroke();
  // Hilt & bronze rhombic guard (汉剑剑格)
  ctx.fillStyle = 'rgba(84, 52, 28, 0.94)';
  ctx.fillRect(-13, -2.5, 13, 5);
  ctx.fillStyle = 'rgba(216, 166, 78, 0.95)';
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(5, 0);
  ctx.lineTo(0, 9);
  ctx.lineTo(-4, 0);
  ctx.closePath();
  ctx.fill();
  // Translucent gleaming blade
  ctx.shadowColor = `rgba(255, 242, 198, ${glow})`;
  ctx.shadowBlur = 9;
  ctx.beginPath();
  ctx.moveTo(4, -3.2);
  ctx.lineTo(length - 10, -1.5);
  ctx.lineTo(length, 0);
  ctx.lineTo(length - 10, 1.5);
  ctx.lineTo(4, 3.2);
  ctx.closePath();
  ctx.fillStyle = 'rgba(244, 248, 250, 0.92)';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(36, 22, 14, 0.85)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.restore();
}

function drawProscenium(ctx, W, H, floorY) {
  // Top carved Han cloud-scroll valance (汉代卷云纹帐幔)
  ctx.save();
  ctx.fillStyle = 'rgba(32, 17, 11, 0.95)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, 30);
  const arches = 8;
  for (let i = arches; i >= 1; i--) {
    const x1 = ((i - 1) / arches) * W;
    const xm = ((i - 0.5) / arches) * W;
    ctx.quadraticCurveTo(xm, 46, x1, 30);
  }
  ctx.closePath();
  ctx.fill();

  // Filigree gold trim along valance & hanging tassels
  ctx.strokeStyle = 'rgba(218, 168, 86, 0.62)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(0, 30);
  for (let i = 1; i <= arches; i++) {
    const x1 = (i / arches) * W;
    const xm = ((i - 0.5) / arches) * W;
    ctx.quadraticCurveTo(xm, 46, x1, 30);
  }
  ctx.stroke();

  for (let i = 1; i < arches; i++) {
    const tx = (i / arches) * W;
    ctx.strokeStyle = 'rgba(186, 62, 38, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(tx, 30);
    ctx.lineTo(tx, 46);
    ctx.stroke();
    ctx.fillStyle = 'rgba(224, 174, 88, 0.82)';
    ctx.beginPath();
    ctx.arc(tx, 31, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Side carved lattice pillars
  ctx.fillStyle = 'rgba(32, 17, 11, 0.94)';
  ctx.fillRect(0, 0, 16, H);
  ctx.fillRect(W - 16, 0, 16, H);

  // Stage wooden apron floor
  const floorGrad = ctx.createLinearGradient(0, floorY, 0, H);
  floorGrad.addColorStop(0, 'rgba(46, 26, 16, 0.96)');
  floorGrad.addColorStop(1, 'rgba(24, 13, 8, 0.99)');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorY, W, H - floorY);

  // Gold stage baseline matching the carved stone horizon
  ctx.strokeStyle = 'rgba(212, 162, 84, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(16, floorY + 1);
  ctx.lineTo(W - 16, floorY + 1);
  ctx.stroke();

  // Traditional corner fretwork (回纹角花)
  ctx.strokeStyle = 'rgba(218, 168, 86, 0.55)';
  ctx.lineWidth = 1.6;
  const s = 26;
  for (const [cx, cy, dx, dy] of [[18, 14, 1, 1], [W - 18, 14, -1, 1]]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * s);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * s, cy);
    ctx.stroke();
  }
  ctx.restore();
}

export function initShadowPlay(container) {
  const canvas = container.querySelector('.shadow-canvas');
  const captionEl = container.querySelector('.shadow-caption');
  const playBtn = container.querySelector('[data-shadow-play]');
  const soundBtn = container.querySelector('[data-shadow-sound]');
  const replayBtn = container.querySelector('[data-stage-replay]');
  const actStatus = container.querySelector('.stage-act-status');
  const actButtons = [...container.querySelectorAll('[data-shadow-act]')];

  const W = 960;
  const H = 380;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');

  const paperGrain = makePaperGrain(W, H);
  const percussion = createPercussion();

  // Load real Han rubbing dyed-leather sprite sheet
  const sheet = new Image();
  let sheetReady = false;
  sheet.onload = () => { sheetReady = true; };
  sheet.src = './media/puppets-feast.webp?v=han-1';

  const motes = Array.from({ length: 22 }, (_, i) => ({
    x: ((i * 97) % W),
    y: ((i * 53) % (H - 60)),
    r: 0.9 + (i % 3) * 0.7,
    vy: -5 - (i % 5) * 2.2,
    vx: ((i % 7) - 3) * 1.8,
    a: 0.16 + (i % 4) * 0.08
  }));

  const sparks = [];

  let actIndex = 0;
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let autoAdvance = true;
  let finished = false;
  let onScreen = true;
  let soundOn = false;
  let t = 0;
  let lastBeat = -1;
  let lastClash = -1;
  let pointerTarget = null;
  let lampCenter = ACTS[0].lampX;

  // Smooth spring state for Xiang Zhuang puppetry
  let xzPos = W * 0.51;
  let xzVel = 0;
  let xzBend = 0;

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
    pointerTarget = null;
    t = 0;
    lastBeat = -1;
    lastClash = -1;
    finished = false;
    if (captionEl) captionEl.textContent = ACTS[actIndex].caption;
    if (actStatus) actStatus.textContent = `${actIndex + 1} / ${ACTS.length} · ${ACTS[actIndex].title}`;
    actButtons.forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === actIndex)));
    if (soundOn) percussion.hit('gong');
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
    soundBtn.textContent = soundOn ? '锣鼓声：开' : '锣鼓声：关';
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    if (soundOn) percussion.hit('gong');
  });

  function toStageCoords(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: clamp(((e.clientX - rect.left) / rect.width) * W, W * 0.30, W * 0.72),
      y: clamp(((e.clientY - rect.top) / rect.height) * H, 40, H - 50)
    };
  }

  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    pointerTarget = toStageCoords(e);
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (!pointerTarget || !e.isPrimary) return;
    pointerTarget = toStageCoords(e);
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
    const curX = pointerTarget?.x ?? xzPos;
    pointerTarget = { x: clamp(curX + step * 24, W * 0.32, W * 0.70), y: H * 0.48 };
  });

  setAct(0);
  syncPlayback();

  let lastTime = performance.now();

  function spawnSparks(sx, sy) {
    for (let i = 0; i < 7; i++) {
      const ang = -Math.PI * 0.85 + Math.random() * Math.PI * 0.9;
      const spd = 45 + Math.random() * 85;
      sparks.push({
        x: sx, y: sy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.38 + Math.random() * 0.22
      });
    }
  }

  function render(now) {
    requestAnimationFrame(render);
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    if (!container.open || !onScreen || document.hidden) return;

    if (playing) {
      t += dt;
      if (soundOn) {
        const rate = actIndex === 1 ? 2.4 : actIndex === 2 ? 2.8 : 1.2;
        const beat = Math.floor(t * rate);
        if (beat !== lastBeat) {
          lastBeat = beat;
          if (actIndex === 0) {
            if (beat % 4 === 0) percussion.hit('clack');
          } else if (actIndex === 1 || actIndex === 2) {
            percussion.hit(beat % 6 === 0 ? 'gong' : beat % 2 === 0 ? 'drum' : 'clack');
          }
        }
      }
      if (autoAdvance && t > ACTS[actIndex].duration && !pointerTarget) {
        if (actIndex < ACTS.length - 1) setAct(actIndex + 1);
        else {
          finished = true;
          playing = false;
          syncPlayback();
        }
      }
    }

    const floorY = H - 52;
    lampCenter += (ACTS[actIndex].lampX - lampCenter) * Math.min(1, dt * 2.5);

    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Backlit oiled mulberry-cotton screen with warm oil-lamp glow & natural flicker
    const flicker = 1 + Math.sin(now * 0.007) * 0.02 + Math.cos(now * 0.019) * 0.012;
    const lx = W * lampCenter;
    const ly = H * 0.46;
    const bg = ctx.createRadialGradient(lx, ly, 22, W * 0.5, H * 0.5, W * 0.64);
    bg.addColorStop(0, `rgba(255, 246, 214, ${0.99 * flicker})`);
    bg.addColorStop(0.42, 'rgba(240, 202, 134, 0.97)');
    bg.addColorStop(0.78, 'rgba(156, 92, 38, 0.98)');
    bg.addColorStop(1, 'rgba(68, 32, 13, 0.99)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle stone-relief border echo in Act 4 (定格石上)
    if (actIndex === 3) {
      const stoneEcho = clamp(t / 1.8, 0, 0.16);
      ctx.strokeStyle = `rgba(74, 46, 22, ${stoneEcho})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(48, 46, W - 96, floorY - 46);
    }

    ctx.drawImage(paperGrain, 0, 0);

    if (!sheetReady) {
      drawProscenium(ctx, W, H, floorY);
      ctx.font = '700 16px "Noto Serif CJK SC", serif';
      ctx.fillStyle = 'rgba(72, 38, 18, 0.85)';
      ctx.textAlign = 'center';
      ctx.fillText('正在装设皮影戏台…', W / 2, H / 2);
      ctx.restore();
      return;
    }

    // 2. Choreography & spring kinematics
    const breath = Math.sin(t * 2.1);
    const danceFast = Math.sin(t * 5.2);
    const danceCos = Math.cos(t * 5.2);

    // Xiang Zhuang target X & torso bend
    let desiredXzX = W * 0.51;
    let desiredBend = 0;
    if (pointerTarget) {
      desiredXzX = pointerTarget.x;
      desiredBend = clamp((pointerTarget.x - xzPos) * 0.006 + (H * 0.5 - pointerTarget.y) * 0.0025, -0.34, 0.38);
    } else if (actIndex === 0) {
      desiredXzX = W * 0.49;
      desiredBend = -0.06 + breath * 0.03;
    } else if (actIndex === 1) {
      // Lunging toward Liu Bang (0.68W) then sweeping back
      const lunge = Math.sin(t * 1.85);
      desiredXzX = W * 0.52 + lunge * 52;
      desiredBend = 0.12 + danceFast * 0.18 + lunge * 0.10;
    } else if (actIndex === 2) {
      desiredXzX = W * 0.47 + Math.sin(t * 2.6) * 24;
      desiredBend = 0.14 + danceFast * 0.16;
    } else {
      desiredXzX = W * 0.51;
      desiredBend = breath * 0.015;
    }

    // Spring-damper integration for authentic bamboo-rod inertia
    const kSpring = 38;
    const kDamp = 10.5;
    xzVel += ((desiredXzX - xzPos) * kSpring - xzVel * kDamp) * dt;
    xzPos += xzVel * dt;
    xzBend += (desiredBend - xzBend) * Math.min(1, dt * 10);

    // Xiang Bo position: kneels at 0.34W normally, leaps to 0.585W between Xiang Zhuang & Liu Bang in Act 2 (index 2)!
    const protectProgress = actIndex === 2 ? clamp(t / 0.85, 0, 1) : 0;
    const xbEase = protectProgress * protectProgress * (3 - 2 * protectProgress);
    const xbX = W * 0.34 + xbEase * (W * 0.245) + (actIndex === 2 ? Math.sin(t * 2.6 + 0.7) * 14 : 0);
    const xbLift = actIndex === 2 ? -10 - Math.abs(danceCos) * 6 : 0;
    const xbBend = actIndex === 2
      ? -0.10 - danceFast * 0.14
      : actIndex === 1
        ? 0.08 + Math.max(0, Math.sin(t * 1.85)) * 0.10 // leans forward nervously as Xiang Zhuang approaches Liu Bang!
        : breath * 0.025;

    // Fan Zeng's Jade Jue cue in Act 1
    if (actIndex === 0) {
      const juePulse = Math.sin(t * 2.4);
      const jueAlpha = clamp(Math.sin((t / ACTS[0].duration) * Math.PI) * 1.3, 0, 0.92);
      drawJadeJue(ctx, W * 0.78, H * 0.25 + juePulse * 3, juePulse, jueAlpha);
    }

    // 3. Render All 6 Authentic Han Rubbing Leather Puppets (Left -> Right matching the stone!)
    // (1) Far-left standing attendant
    drawArticulatedPuppet(ctx, sheet, ATLAS.att1, {
      x: W * 0.10, y: floorY, targetH: 172,
      bend: breath * 0.02,
      screenDepth: 0.25,
      label: '仆从', sublabel: '垂手侍立'
    });

    // (2) Crouching attendant
    drawArticulatedPuppet(ctx, sheet, ATLAS.att2, {
      x: W * 0.20, y: floorY + 2, targetH: 192,
      bend: 0.03 + Math.sin(t * 2.3 + 1) * 0.03,
      screenDepth: 0.15,
      label: '仆从', sublabel: '屈膝侍立'
    });

    // (5) Liu Bang (drawn before Xiang Bo when Xiang Bo shields him in front!)
    const threat = clamp((xzPos - W * 0.50) / 80, 0, 1);
    const lbBend = actIndex === 0
      ? -0.10 - Math.abs(Math.sin(t * 1.5)) * 0.08 // bowing toward Xiang Yu (to his right)
      : actIndex === 1
        ? 0.08 * threat // recoils slightly away from Xiang Zhuang's blade!
        : breath * 0.02;
    drawArticulatedPuppet(ctx, sheet, ATLAS.liubang, {
      x: W * 0.68, y: floorY + 3, targetH: 196,
      bend: lbBend,
      highlight: actIndex === 0 ? 0.35 : 0,
      label: '刘邦', sublabel: '戴冠拱手'
    });

    // (6) Xiang Yu (far right, pressing sword hilt)
    drawArticulatedPuppet(ctx, sheet, ATLAS.xiangyu, {
      x: W * 0.865, y: floorY + 2, targetH: 192,
      bend: actIndex === 0 ? 0.03 * breath : -0.02 + 0.02 * breath,
      highlight: actIndex === 0 ? 0.35 : 0,
      label: '项羽', sublabel: '按剑跪坐'
    });

    // Sword-arc gleam behind Xiang Zhuang during sword dance
    const dancing = actIndex === 1 || actIndex === 2 || Boolean(pointerTarget);
    if (dancing) {
      ctx.save();
      const arcAlpha = 0.20 + Math.abs(danceFast) * 0.26;
      const grad = ctx.createRadialGradient(xzPos + 14, floorY - 135, 18, xzPos + 14, floorY - 135, 115);
      grad.addColorStop(0, 'rgba(255, 245, 205, 0)');
      grad.addColorStop(0.72, `rgba(255, 236, 176, ${arcAlpha})`);
      grad.addColorStop(1, 'rgba(255, 210, 120, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(xzPos + 10, floorY - 118, 92, -1.9 + xzBend * 1.4, -0.15 + xzBend * 1.4);
      ctx.stroke();
      ctx.restore();
    }

    // (4) Xiang Zhuang (center protagonist, real Han sword-dance figure!)
    const xzBounce = dancing ? -Math.abs(danceFast) * 7 : 0;
    drawArticulatedPuppet(ctx, sheet, ATLAS.xiangzhuang, {
      x: xzPos, y: floorY + 2 + xzBounce, targetH: 212,
      bend: xzBend,
      baseTilt: clamp(xzVel * 0.0008, -0.12, 0.12),
      rodHand: [0.76, 0.28],
      rodSwing: Math.sin(t * 5.2),
      highlight: actIndex === 1 || pointerTarget ? 0.65 : 0.2,
      label: '项庄', sublabel: '扬臂舞剑'
    });

    // (3) Xiang Bo (shields Liu Bang in Act 3 with raised bronze sword!)
    drawArticulatedPuppet(ctx, sheet, ATLAS.xiangbo, {
      x: xbX, y: floorY + 2 + xbLift, targetH: 194,
      bend: xbBend,
      flipX: actIndex === 2 ? -1 : 1, // turns to face Xiang Zhuang while shielding Liu Bang!
      rodHand: actIndex === 2 ? [0.78, 0.42] : null,
      rodSwing: -danceFast,
      highlight: actIndex === 2 ? 0.7 : 0,
      label: '项伯', sublabel: actIndex === 2 ? '拔剑翼蔽' : '拱手欲起'
    });

    if (actIndex === 2 && xbEase > 0.45) {
      const swordX = xbX - 28;
      const swordY = floorY - 108 + xbLift;
      const sAng = -2.15 + danceFast * 0.28;
      drawBronzeSword(ctx, swordX, swordY, sAng, 82, 0.6);

      // Periodic blade clash sparks & metallic ring!
      const clashCycle = Math.floor(t * 1.8);
      if (playing && clashCycle !== lastClash && Math.abs(xzPos - xbX) < 150) {
        lastClash = clashCycle;
        spawnSparks((xzPos + xbX) * 0.5 + 8, floorY - 148);
        if (soundOn) percussion.hit('clash');
      }
    }

    // Render metallic sword sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 150 * dt;
      sp.life -= dt;
      if (sp.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.strokeStyle = `rgba(255, 244, 186, ${clamp(sp.life * 2.5, 0, 1)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sp.x, sp.y);
      ctx.lineTo(sp.x - sp.vx * 0.035, sp.y - sp.vy * 0.035);
      ctx.stroke();
      ctx.restore();
    }

    // Floating dust motes in the warm oil-lamp beam
    for (const m of motes) {
      if (playing) {
        m.y += m.vy * dt;
        m.x += m.vx * dt;
        if (m.y < 34) { m.y = floorY - 8; m.x = 30 + Math.random() * (W - 60); }
      }
      ctx.fillStyle = `rgba(255, 238, 192, ${m.a})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Carved theater proscenium & subtle puppetry hint badge in Act 2
    drawProscenium(ctx, W, H, floorY);

    if (pointerTarget) {
      ctx.fillStyle = 'rgba(255, 236, 186, 0.85)';
      ctx.font = '400 12px "Noto Sans CJK SC", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('正在操偶 · 项庄', W - 26, 56);
    }

    ctx.restore();
  }

  requestAnimationFrame(render);
}
