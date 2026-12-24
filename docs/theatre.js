import { drawScene } from './scenes.js?v=curtain-1';

const plays = {
  feast: [
    [8, '鸿门设宴', '刘邦前来谢罪，项羽留他入席。', '范增三次举起玉玦，暗示项羽动手。'],
    [10, '项庄舞剑', '穿红衣的项庄起身，请求舞剑助兴。', '他一边舞剑，一边向右侧的刘邦靠近。'],
    [10, '项伯护刘', '青衣的项伯也起身了。他挡在项庄和刘邦之间。', '两人同在舞剑，一个想接近刘邦，一个在保护他。'],
    [7, '回到石上', '灯影渐暗，六个人物重新排在拓片上。', '再看画心。舞者的双袖向两边展开，两旁的人却几乎静止。']
  ],
  aq: [
    [10, '上层童戏', '榻上的孩子叫许阿瞿。右边的孩子在玩什么？', '顺着细绳看过去，那只装着轮子的小鸟就是鸠车。'],
    [11, '下层百戏', '有人击节，有人把丸子抛向空中。', '中间的舞者踩着节拍，在盘和鼓之间起舞。'],
    [10, '年甫五岁', '上下两层合在一起，左边还有六列铭文。', '“年甫五岁，去离世荣。”他离世时才五岁。']
  ]
};
const clamp = (v, max = 1) => Math.min(max, Math.max(0,v));
const stamp = t => '0:' + String(Math.floor(t)).padStart(2,'0');

async function image(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

// Short resonant accents follow the scene clock. No intervals keep playing offscreen.
function accent(ac, key, act, n) {
  const at = ac.currentTime;
  const drum = key === 'feast' ? (n % 4 !== 2) : (act === 1 && n%2 === 0);
  const freq = drum ? (n % 4 ? 115 : 82) :
    (key === 'feast' ? 196 : [294,370,440,587,494,440,370,330][n%8]);
  const length = drum ? .32 : 1.1;
  for (const [harmonic,volume] of [[1,.095],[2.01,.036],[3.03,.015],[5.04,.006]]) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(freq * harmonic * (drum ? 1.8 : 1.012),at);
    o.frequency.exponentialRampToValueAtTime(freq * harmonic,at+.052);
    g.gain.setValueAtTime(0,at);
    g.gain.linearRampToValueAtTime(volume,at+.01);
    g.gain.exponentialRampToValueAtTime(.0001,at+length/Math.sqrt(harmonic));
    o.connect(g).connect(ac.destination);
    o.start(at); o.stop(at+length+.03);
  }
}

export async function initTheatre(root) {
  const key = root.closest('[data-exhibit]').dataset.exhibit;
  const acts = plays[key], ends = [];
  const duration = acts.reduce((s,a,i) => ends[i] = s+a[0],0);
  const find = query => root.querySelector(query);
  const canvas = find('canvas'), panel = find('.playhouse');
  const status = find('.stage-act-status'), caption = find('.shadow-caption');
  const play = find('[data-play]'), replay = find('[data-stage-replay]');
  const sound = find('[data-sound]'), expand = find('[data-expand]');
  const seek = find('input'), hint = find('.stage-hint'), clock = find('output');
  const tabs = [...root.querySelectorAll('[data-act]')];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(orientation: landscape) and (max-height: 620px)');
  const [sheet, rubbing] = await Promise.all([
    image('./media/puppets-'+key+'.webp'), image('./media/'+key+'-rubbing.webp')
  ]);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  canvas.width = window.devicePixelRatio > 1 ? 1920 : 1440;
  canvas.height = canvas.width * 440/960;
  ctx.scale(canvas.width/960, canvas.width/960);
  let time = 0, act = -1, playing = !motion.matches, target = null;
  let visible = false, lastFrame, pending = 0, beat = -1, ac, muted = true;
  let dragging = null, keyTimer, expanded = false;
  const running = () => root.open && visible && !document.hidden && playing && target === null;
  const canControl = () => act < acts.length-1;
  const source = key === 'feast' ? '据《史记》演绎' : '据画像石演绎';
  function describeStage() {
    const subject = key === 'feast' ? '项庄' : act === 0 ? '鸠车' : '舞者';
    if (expanded || compact.matches) {
      const action = canControl() ? '横拖或按左右键移动'+subject : '影偶取自拓片';
      hint.textContent = action+' · '+source;
    } else {
      hint.textContent = canControl() ? '横拖幕布或按左右键，移动'+subject+'。' : '影偶取自本件拓片，动作与配色为艺术演绎。';
    }
  }
  compact.addEventListener('change',describeStage);
  clock.setAttribute('aria-live','off');
  function sync() {
    play.textContent = time >= duration ? '重播' : playing ? '暂停' : time === 0 ? '播放' : '继续';
    play.setAttribute('aria-pressed', String(playing));
    sound.textContent = muted ? '开启配乐' : '关闭配乐';
    sound.setAttribute('aria-pressed', String(!muted));
  }
  function draw(tick = false) {
    const index = Math.min(acts.length-1, ends.filter(x=>x<=time).length);
    if (act !== index) {
      act = index; beat = -1;
      status.textContent = (act+1)+' / '+acts.length+'　'+acts[act][1];
      tabs.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===act)));
      describeStage();
      canvas.style.cursor = canControl() ? 'grab' : 'default';
    }
    const t = time-(ends[act-1] || 0), progress = t/acts[act][0];
    const text = acts[act][progress < .48 ? 2 : 3];
    if (caption.textContent !== text) caption.textContent = text;
    seek.value = time.toFixed(2);
    seek.setAttribute('aria-valuetext',stamp(time)+'，'+acts[act][1]);
    clock.textContent = stamp(time)+' / '+stamp(duration);
    drawScene(ctx, {key,sheet,rubbing,act,t,progress,time,target,reduced:false});
    if (tick && !muted && ac && canControl()) {
      const n = Math.floor(t * (act===0 ? 1.45 : key==='aq' ? 2.35 : 2.1));
      if (n!==beat) { accent(ac,key,act,n); beat=n; }
    }
  }
  function frame(now) {
    pending=0;
    if (!running()) return;
    if (lastFrame === undefined) lastFrame=now;
    const delta=(now-lastFrame)/1000;
    if (delta>=1/32) {
      time=clamp(time+Math.min(.15,delta),duration);
      lastFrame=now;
      draw(true);
      if (time===duration) { playing=false; sync(); return; }
    }
    pending=requestAnimationFrame(frame);
  }
  function schedule() {
    cancelAnimationFrame(pending);
    lastFrame=undefined;
    if (running()) pending=requestAnimationFrame(frame);
  }
  function update(value,run=playing) {
    clearTimeout(keyTimer); dragging=null;
    target=null;
    time=clamp(value,duration); playing=run && time<duration;
    if (playing) document.dispatchEvent(new CustomEvent('exhibitplay',{detail:root}));
    draw(); sync(); schedule();
  }
  play.onclick=()=>update(time===duration?0:time,!playing);
  replay.onclick=()=>update(0,true);
  tabs.forEach((btn,i)=>btn.onclick=()=>update(ends[i-1]||0,playing||time===duration));
  seek.oninput=()=>update(Number(seek.value));
  sound.onclick=async()=>{
    try {
      ac ||= new (window.AudioContext||window.webkitAudioContext)();
      muted=!muted;
      if (muted) await ac.suspend();
      else {
        await ac.resume(); beat=-1;
        document.dispatchEvent(new CustomEvent('exhibitplay',{detail:root}));
      }
      sync();
    } catch { muted=true; sound.textContent='配乐不可用'; }
  };
  function drag(x) {
    target=clamp(x);
    draw();schedule();
  }
  function release() {
    if (target===null) return;
    clearTimeout(keyTimer); target=null;dragging=null;
    draw();schedule();
  }
  const pointer=e=>{
    const box=canvas.getBoundingClientRect();
    drag((e.clientX-box.left)/box.width);
  };
  canvas.onpointerdown=e=>{
    if (!canControl()||!e.isPrimary||e.button!==0) return;
    clearTimeout(keyTimer);
    dragging=e.pointerId;canvas.setPointerCapture(dragging);pointer(e);
  };
  canvas.onpointermove=e=>{if (dragging===e.pointerId) pointer(e);};
  for (const type of ['pointerup','lostpointercapture','pointercancel','blur']) canvas.addEventListener(type,release);
  canvas.onkeydown=e=>{
    if (e.key===' ') { e.preventDefault();play.click();return; }
    if (!canControl()||!['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();clearTimeout(keyTimer);
    drag((target??.5)+(e.key==='ArrowLeft'?-.14:.14));
    keyTimer=setTimeout(release,560);
  };
  // Keep keyboard navigation inside the enlarged stage. Preserve any pre-existing inert state.
  const background = [];
  function stageKeys(e) {
    if (e.key==='Escape') {
      e.preventDefault();
      wide(false);
    } else if (e.key==='Tab') {
      const active = document.activeElement;
      if (!panel.contains(active) || active === (e.shiftKey ? canvas : tabs.at(-1))) {
        e.preventDefault();
        (e.shiftKey ? tabs.at(-1) : canvas).focus();
      }
    }
  }
  function wide(on) {
    if (expanded === on) return;
    expanded=on;
    panel.classList.toggle('expanded',on);
    document.body.classList.toggle('watching',on);
    expand.textContent=on?'退出大屏':'大屏';
    expand.setAttribute('aria-pressed',String(on));
    describeStage();
    if (on) {
      for (let node=panel; node!==document.body; node=node.parentElement) {
        for (const sibling of node.parentElement.children) {
          if (sibling===node || sibling.inert || !(sibling instanceof HTMLElement)) continue;
          sibling.inert=true;
          background.push(sibling);
        }
      }
      panel.setAttribute('role','dialog');
      panel.setAttribute('aria-modal','true');
      panel.setAttribute('aria-label',key === 'feast' ? '鸿门宴皮影戏' : '许阿瞿皮影戏');
      document.addEventListener('keydown',stageKeys);
      canvas.focus({preventScroll:true});
    } else {
      document.removeEventListener('keydown',stageKeys);
      panel.removeAttribute('role');
      panel.removeAttribute('aria-modal');
      panel.removeAttribute('aria-label');
      for (const el of background) el.inert=false;
      background.length=0;
      (root.open ? expand : find('summary')).focus({preventScroll:true});
    }
  }
  expand.onclick=()=>wide(!expanded);
  root.addEventListener('toggle',()=>{if(!root.open){ release(); if(expanded)wide(false); } schedule();});
  window.addEventListener('hashchange',()=>{if(expanded && location.hash!=='#'+root.id)wide(false);});
  document.addEventListener('visibilitychange',schedule);
  document.addEventListener('exhibitplay',e=>{if (e.detail!==root&&playing) update(time,false);});
  motion.addEventListener('change',()=>{if(motion.matches)update(time,false);});
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting; schedule();
  }).observe(canvas);
  panel.hidden=false;
  find('.stage-load').hidden=true;
  draw(); sync(); schedule();
}
