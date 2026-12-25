import { setupProbe } from './probe.js?v=14';
import { reply } from './guide.js?v=catalog-76a';

const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
const controlsTemplate = document.querySelector('#viewer-controls');
const enhancedImages = new Map();

async function enhance(source) {
  const original = new Image();
  original.src = source;
  await original.decode();
  const canvas = document.createElement('canvas');
  canvas.width = original.naturalWidth;
  canvas.height = original.naturalHeight;
  const context = canvas.getContext('2d');
  context.drawImage(original, 0, 0);
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  const histogram = new Uint32Array(256);
  const luminosity = new Uint8Array(image.data.length / 4);
  for (let i = 0; i < luminosity.length; i++) {
    const at = i * 4;
    luminosity[i] = Math.round(.2126 * image.data[at] + .7152 * image.data[at+1] + .0722 * image.data[at+2]);
    histogram[luminosity[i]]++;
  }
  function quantile(fraction) {
    let count = 0, value = 0;
    while (value < 255 && (count += histogram[value]) < luminosity.length * fraction) value++;
    return value;
  }
  const black = quantile(.09), white = quantile(.91);
  for (let i = 0; i < luminosity.length; i++) {
    const at = i * 4;
    const value = Math.round(255 * clamp((luminosity[i]-black)/Math.max(1,white-black),0,1));
    image.data[at] = image.data[at+1] = image.data[at+2] = value;
  }
  context.putImageData(image, 0, 0);
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(result => result ? resolve(result) : reject(new Error('无法生成增强图')), 'image/webp', .92);
  });
  return { url: URL.createObjectURL(blob), width: canvas.width, height: canvas.height, black, white };
}

function enhancedImage(source) {
  if (!enhancedImages.has(source)) {
    enhancedImages.set(source, enhance(source).catch(error => {
      enhancedImages.delete(source);
      throw error;
    }));
  }
  return enhancedImages.get(source);
}

for (const exhibit of document.querySelectorAll('.exhibit')) {
  const viewer = exhibit.querySelector('.viewer');
  const viewport = viewer.querySelector('.viewport');
  const picture = viewport.querySelector('img');
  const comparison = new Image();
  comparison.className = 'comparison';
  comparison.alt = viewer.dataset.title + '拓片';
  comparison.draggable = false;
  const stonePane = document.createElement('div');
  const rubbingPane = document.createElement('div');
  stonePane.className = 'stone-pane';
  rubbingPane.className = 'rubbing-pane';
  rubbingPane.hidden = true;
  const reticle = document.createElement('span');
  reticle.className = 'focus-reticle';
  reticle.setAttribute('aria-hidden', 'true');
  stonePane.append(picture, reticle);
  let animateTimer;
  function triggerAnimation() {
    viewport.classList.add('is-animating');
    clearTimeout(animateTimer);
    animateTimer = setTimeout(() => viewport.classList.remove('is-animating'), 480);
  }
  // Landmarks on the two source images, expressed as percentages of their own frames.
  const rubbingTarget = reticle.cloneNode();
  rubbingPane.append(comparison,rubbingTarget);
  const landmarks = exhibit.dataset.exhibit==='feast' ?
    [[10.5,55,10,46],[20,55,20,47],[34,55,35,48],[51,54,52,47],[67,55,68,46],[86,55,86,48]]:
    [[84,31,85,33],[50,57,50,61],[10,49,7,49]];
  for(const [index,b] of [...exhibit.querySelectorAll('.focus-list button,.figure-names button')].entries()){
    const [sx,sy,rx,ry]=landmarks[index];Object.assign(b.dataset,{sx,sy,rx,ry});
  }
  function landmark(rub=false){
    const data=focusedDetail.dataset;
    return [Number((rub?data.rx:data.sx)??data.x)/100,Number((rub?data.ry:data.sy)??data.y)/100];
  }
  viewport.append(stonePane, rubbingPane);
  viewer.append(controlsTemplate.content.cloneNode(true));
  const controls = viewer.querySelector('.controls');
  const minimap = controls.querySelector('.minimap');
  const miniature = minimap.querySelector('img');
  const bounds = minimap.querySelector('span');
  const scaleLabel = controls.querySelector('output');
  const focusControls = [...exhibit.querySelectorAll('.focus-list button, .figure-names button')];
  const note = exhibit.querySelector('.observation');
  const taskActions = exhibit.querySelector('.task-actions');
  const taskFeedback = exhibit.querySelector('.task-feedback');
  const taskImage = exhibit.querySelector('[data-task-image]');
  const taskCompare = exhibit.querySelector('[data-task-compare]');
  const taskReset = exhibit.querySelector('[data-task-reset]');
  let focusedDetail;
  const points = new Map();
  let x = 0, y = 0, scale = 1, mode = 'stone';

  function dimensions() {
    const width = viewport.clientWidth / (mode === 'compare' ? 2 : 1), height = viewport.clientHeight;
    const ratio = (picture.naturalWidth || width || 1) / (picture.naturalHeight || height || 1);
    return { width, height, fitWidth: Math.min(width, height * ratio), fitHeight: Math.min(height, width / ratio), ratio };
  }

  function paint() {
    const { width, height, fitWidth, fitHeight, ratio } = dimensions();
    const sw = fitWidth * scale || 1, sh = fitHeight * scale || 1;
    const maxX = Math.max(0, (sw - width) / 2), maxY = Math.max(0, (sh - height) / 2);
    x = clamp(x, -maxX, maxX);
    y = clamp(y, -maxY, maxY);
    picture.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
    rubbingTarget.classList.remove("is-visible");
    if (!rubbingPane.hidden) {
      const compareRatio = (comparison.naturalWidth || 1) / (comparison.naturalHeight || 1);
      const cw = Math.min(width, height * compareRatio) * scale;
      const ch = Math.min(height, width / compareRatio) * scale;
      const [sx,sy]=focusedDetail?landmark():[0,0];
      const [rx,ry]=focusedDetail?landmark(true):[0,0];
      const weight = Math.min(1,scale-1);
      const compareX = clamp(x*cw/sw+(sx-rx)*cw*weight,-Math.max(0,(cw-width)/2),Math.max(0,(cw-width)/2));
      const compareY = clamp(y*ch/sh+(sy-ry)*ch*weight,-Math.max(0,(ch-height)/2),Math.max(0,(ch-height)/2));
      if(focusedDetail){
        rubbingTarget.style.left = (width/2+compareX+(rx-.5)*cw)+'px';
        rubbingTarget.style.top = (height/2+compareY+(ry-.5)*ch)+'px';
        rubbingTarget.classList.add('is-visible');
      }
      comparison.style.transform = `translate(${compareX}px,${compareY}px) scale(${scale})`;
    }
    if (focusedDetail) {
      const [u,v]=landmark(mode==='rubbing');
      reticle.style.left = `${width / 2 + x + (u - 0.5) * fitWidth * scale}px`;
      reticle.style.top = `${height / 2 + y + (v - 0.5) * fitHeight * scale}px`;
      reticle.classList.add('is-visible');
    } else {
      reticle.classList.remove('is-visible');
    }
    viewport.classList.toggle('is-zoomed', scale > 1);
    scaleLabel.value = `${Math.round(scale * 100)}%`;
    const mw = Math.min(minimap.clientWidth, minimap.clientHeight * ratio), mh = mw / ratio;
    const left = clamp((sw / 2 - x - width / 2) / sw, 0, 1);
    const top = clamp((sh / 2 - y - height / 2) / sh, 0, 1);
    bounds.style.cssText = `left:${(minimap.clientWidth-mw)/2+left*mw}px;top:${(minimap.clientHeight-mh)/2+top*mh}px;width:${mw*Math.min(1,width/sw)}px;height:${mh*Math.min(1,height/sh)}px`;
  }

  function reset() {
    triggerAnimation();
    x = y = 0;
    scale = 1;
    paint();
  }

  function zoom(value, anchorX = 0, anchorY = 0) {
    const next = clamp(value, 1, 8);
    x = anchorX - (anchorX - x) * next / scale;
    y = anchorY - (anchorY - y) * next / scale;
    scale = next;
    paint();
  }

  function seek(u, v, next = 2.65) {
    triggerAnimation();
    const { fitWidth, fitHeight } = dimensions();
    scale = next;
    x = (.5 - u) * fitWidth * scale;
    y = (.5 - v) * fitHeight * scale;
    paint();
  }

  function positionDetail() {
    if (focusedDetail) {
      seek(...landmark(mode==='rubbing'));
    } else {
      paint();
    }
  }

  function updateTask() {
    for (const button of focusControls) {
      button.setAttribute('aria-pressed', String(button === focusedDetail));
    }
    taskFeedback.textContent = focusedDetail?.dataset.description ?? '';
    taskImage.hidden = !focusedDetail;
    taskReset.hidden = !focusedDetail;
    taskCompare.hidden = !focusedDetail;
    taskCompare.setAttribute('aria-pressed', String(mode === 'compare'));
    taskImage.textContent = mode === 'rubbing' ? '看同一处原石' : '看同一处拓片';
  }

  function resetDetail() {
    focusedDetail = undefined;
    updateTask();
    reset();
  }

  async function selectImage(target) {
    mode = target;
    lastBox=undefined;
    for (const button of controls.querySelectorAll('[data-media]')) button.setAttribute('aria-pressed', String(target === button.dataset.media));
    rubbingPane.hidden = target !== 'compare';
    viewer.classList.toggle('is-comparing', !rubbingPane.hidden);
    if (!rubbingPane.hidden && !comparison.hasAttribute('src')) comparison.src = viewer.dataset.rubbing;
    let source = target === 'rubbing' ? viewer.dataset.rubbing : viewer.dataset.stone;
    if (target === 'enhanced') {
      try { source = (await enhancedImage(source)).url; }
      catch { if (mode === target) { await selectImage('stone'); note.textContent = '刻线增强暂时不可用。'; } return; }
      if (mode !== target) return;
    }
    picture.src = source;
    picture.alt = viewer.dataset.title + ({ rubbing:'拓片', enhanced:'原石刻线增强图' }[target] || '原石');
    miniature.src = picture.src;
    note.textContent = {compare:'左侧为原石，右侧为拓片。两图同步放大和移动。', enhanced:'原石摄影经过灰度和对比度增强，方便辨看刻痕。', rubbing:'可放大拓片，或点下方名称看局部。', stone:'可直接放大、拖动原石，或点下方名称看局部。'}[target];
    updateTask();
    if (focusedDetail) positionDetail();
    else reset();
  }

  miniature.src = picture.src;
  picture.addEventListener('load', positionDetail);
  comparison.addEventListener('load', paint);
  let lastBox;
  new ResizeObserver(()=>{
    const {fitWidth,fitHeight}=dimensions();
    if(lastBox?.w&&lastBox.h&&fitWidth&&fitHeight){
      x*=fitWidth/lastBox.w; y*=fitHeight/lastBox.h;
    }
    lastBox={w:fitWidth,h:fitHeight};
    paint();
  }).observe(viewport);
  controls.addEventListener('click', async event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.media) await selectImage(button.dataset.media);
    else if (button.dataset.tool === 'in') zoom(scale * 1.3);
    else if (button.dataset.tool === 'out') zoom(scale / 1.3);
    else if (button.dataset.tool === 'reset') resetDetail();
    else if (button.dataset.tool === 'fullscreen') {
      try { if (document.fullscreenElement) await document.exitFullscreen(); else await viewer.requestFullscreen(); }
      catch { note.textContent = '当前浏览器未开启全屏。仍可使用缩放和拖动。'; }
    } else if (button === minimap) {
      const rect = minimap.getBoundingClientRect();
      const { ratio } = dimensions();
      const mw = Math.min(rect.width, rect.height*ratio), mh = mw / ratio;
      seek(clamp((event.clientX-rect.left-(rect.width-mw)/2)/mw,0,1), clamp((event.clientY-rect.top-(rect.height-mh)/2)/mh,0,1), Math.max(scale, 2));
    }
  });
  function showDetail(button) {
    focusedDetail = button;
    note.textContent = button.dataset.description;
    updateTask();
    positionDetail();
  }

  for (const button of focusControls) button.addEventListener('click', () => {
    showDetail(button);
    viewer.scrollIntoView({block:'center', behavior:'instant'});
  });

  taskActions.hidden = false;
  for (const trigger of exhibit.querySelectorAll('[data-find]')) {
    trigger.hidden = false;
    trigger.addEventListener('click', async () => {
      const detail = trigger.dataset.y
        ? trigger : focusControls.find(button => button.dataset.x === trigger.dataset.find);
      if (!detail) return;
      showDetail(detail);
      const chosenMode = trigger.dataset.findMode === 'detail'
        ? (matchMedia('(max-width: 700px)').matches ? 'rubbing' : 'compare')
        : (trigger.dataset.findMode ?? 'stone');
      await selectImage(chosenMode);
      if (!taskActions.contains(trigger)) taskActions.closest('.gallery-task').scrollIntoView({ block: 'start', behavior:'instant' });
      taskImage.focus({ preventScroll: true });
    });
  }
  taskImage.addEventListener('click', () => selectImage(mode === 'rubbing' ? 'stone' : 'rubbing'));
  taskCompare.addEventListener('click', () => selectImage(mode === 'compare' ? 'stone' : 'compare'));
  taskReset.addEventListener('click', () => {
    taskActions.querySelector('[data-find]')?.focus({ preventScroll: true });
    resetDetail();
    selectImage('stone');
  });

  function anchorAt(x, y) {
    const rect = viewport.getBoundingClientRect();
    const px = x - rect.left;
    const center = mode === 'compare' ? rect.width * (px < rect.width/2 ? .25 : .75) : rect.width/2;
    return [px-center, y-rect.top-rect.height/2];
  }
  viewport.addEventListener('wheel', event => {
    if (document.activeElement !== viewport && !event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    zoom(scale * Math.exp(-clamp(event.deltaY,-100,100)*.0055), ...anchorAt(event.clientX,event.clientY));
  }, { passive: false });
  viewport.addEventListener('dblclick', event => zoom(scale >= 5 ? 1 : scale * 1.7, ...anchorAt(event.clientX,event.clientY)));
  viewport.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    viewport.setPointerCapture(event.pointerId);
    points.set(event.pointerId, [event.clientX,event.clientY]);
    viewport.classList.remove('is-animating');
    viewport.classList.add('is-panning');
  });
  viewport.addEventListener('pointermove', event => {
    const old = points.get(event.pointerId);
    if (!old) return;
    const next = [event.clientX,event.clientY];
    const peers = [...points].filter(([id]) => id !== event.pointerId);
    points.set(event.pointerId, next);
    if (peers.length === 1) {
      const [, peer] = peers[0];
      const previousDistance = Math.hypot(old[0]-peer[0],old[1]-peer[1]);
      if (previousDistance > 0) zoom(scale*Math.hypot(next[0]-peer[0],next[1]-peer[1])/previousDistance,
        ...anchorAt((next[0]+peer[0])/2,(next[1]+peer[1])/2));
    } else if (!peers.length) {
      x += next[0]-old[0];
      y += next[1]-old[1];
      paint();
    }
  });
  function endPointer(event) {
    points.delete(event.pointerId);
    if (!points.size) viewport.classList.remove('is-panning');
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) viewport.addEventListener(type,endPointer);
  viewport.addEventListener('keydown', event => {
    const scroll = { ArrowLeft:[35,0], ArrowRight:[-35,0], ArrowUp:[0,35], ArrowDown:[0,-35] }[event.key];
    if (scroll) { x += scroll[0]; y += scroll[1]; paint(); }
    else if (['+','='].includes(event.key)) zoom(scale*1.3);
    else if (event.key === '-') zoom(scale/1.3);
    else if (event.key === '0') resetDetail();
    else return;
    event.preventDefault();
  });
  document.addEventListener('fullscreenchange', () => {
    controls.querySelector('[data-tool="fullscreen"]').textContent = document.fullscreenElement === viewer ? '退出全屏' : '全屏';
  });
  const film = exhibit.querySelector('.film');
  const video = film.querySelector('video');
  const failure = film.querySelector('.film-error');
  video.addEventListener('error',()=>{failure.hidden=false;});
  video.addEventListener('playing',()=>{failure.hidden=true;});
  failure.querySelector('button').onclick=()=>{
    video.load();
    video.play().catch(()=>{failure.hidden=false;});
  };
  document.addEventListener('exhibitplay',e=>{if(e.detail!==video) video.pause();});
  video.addEventListener('play',()=>document.dispatchEvent(new CustomEvent('exhibitplay',{detail:video})));
  film.querySelector('summary').addEventListener('click',()=>{ if(film.open) video.pause(); });
  document.addEventListener('visibilitychange',()=>{if(document.hidden) video.pause();});
  new IntersectionObserver(([entry])=>{
    if (!entry.isIntersecting && !document.pictureInPictureElement && !document.fullscreenElement) video.pause();
  }).observe(video);
  function loadFilm() {
    if (!video.hasAttribute('src')) video.src = film.dataset.video;
  }
  film.addEventListener('toggle', () => {
    if (film.open) loadFilm();
    else video.pause();
  });
  // A basic classroom HTTP server can ignore Range requests; make its local videos seekable.
  let localMedia, selection=0;
  async function scene(at) {
    const id=++selection;
    if (at>0 && ['127.0.0.1','localhost','[::1]'].includes(location.hostname) && !video.src.startsWith('blob:')) {
      try {
        localMedia ||= fetch(film.dataset.video).then(r=>{if(!r.ok)throw Error();return r.blob()}).then(URL.createObjectURL.bind(URL));
        const src=await localMedia;
        if (id!==selection||!film.open) return;
        video.src=src;
      } catch {localMedia=null;}
    }
    if (video.readyState) video.currentTime = at;
    else video.onloadedmetadata=()=>{video.currentTime=at; video.onloadedmetadata=null;};
    video.play().catch(error => {
      if (error.name!=='AbortError' && error.name!=='NotAllowedError') failure.hidden=false;
    });
  }
  const chapters = [...film.querySelectorAll('[data-time]')];
  for (const chapter of film.querySelectorAll('[data-time],[data-seek]')) {
    chapter.addEventListener('click', () => {
      loadFilm();
      const at = Number(chapter.dataset.time ?? chapter.dataset.seek);
      scene(at);
      if (chapter.hasAttribute('data-seek')) video.scrollIntoView({block:'center',behavior:'instant'});
    });
  }
  video.addEventListener('timeupdate', () => {
    const cur = video.currentTime;
    let active = null;
    for (const ch of chapters) {
      if (cur + 0.01 >= Number(ch.dataset.time)) active = ch;
    }
    for (const ch of chapters) {
      ch.setAttribute('aria-pressed', String(ch === active));
    }
  });
}

const brightnessPalette = [
  [34, 45, 147], [39, 110, 204], [67, 189, 192], [119, 192, 84],
  [246, 216, 74], [236, 124, 47], [173, 44, 57]
];
const brightnessColors = Array.from({ length: 256 }, (_, value) => {
  const position = value / 255 * (brightnessPalette.length - 1);
  const left = Math.min(Math.floor(position), brightnessPalette.length - 2);
  const blend = position - left;
  return brightnessPalette[left].map((channel, index) =>
    Math.round(channel + (brightnessPalette[left + 1][index] - channel) * blend));
});

function smoothLuminance(values, width, height) {
  const horizontal = new Float32Array(values.length);
  const smooth = new Float32Array(values.length);
  const radius = 4;
  const span = radius * 2 + 1;
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      let sum = 0;
      for (let offset = -radius; offset <= radius; offset++) {
        sum += values[row * width + clamp(col + offset, 0, width - 1)];
      }
      horizontal[row * width + col] = sum / span;
    }
  }
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      let sum = 0;
      for (let offset = -radius; offset <= radius; offset++) {
        sum += horizontal[clamp(row + offset, 0, height - 1) * width + col];
      }
      smooth[row * width + col] = sum / span;
    }
  }
  return smooth;
}

function swordTone(light, base, x, y) {
  // A feathered region follows the sword and sleeve within this specific crop.
  const sword = Math.exp(-(((x - .55) / .31) ** 2)) * Math.exp(-(((y - .31) / .29) ** 2));
  const sleeve = Math.exp(-(((x - .46) / .21) ** 2)) * Math.exp(-(((y - .57) / .27) ** 2));
  const focus = Math.max(sword, sleeve);
  const residual = light - base;
  const detail = Math.sign(residual) * Math.max(0, Math.abs(residual) - (1 - focus) * 1.7);
  // Soft S curve on the base layer, then add back fine detail with a spatially varying gain.
  const tone = 150 + 95 * Math.tanh((base-166) * (1.28 + .38 * focus) / 95);
  const edge = detail * (.68 + .82 * focus);
  const room = edge>0 ? 251-tone : tone-6;
  return tone + room * Math.tanh(edge / room);
}

function labPixels(canvas, original, crop) {
  const [left, top, width, height] = crop ?? [0, 0, 1, 1];
  const cropWidth = original.naturalWidth * width;
  const cropHeight = original.naturalHeight * height;
  const ratio = Math.min(1, 1400 / Math.max(cropWidth, cropHeight));
  canvas.width = Math.round(cropWidth * ratio);
  canvas.height = Math.round(cropHeight * ratio);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(original, original.naturalWidth * left, original.naturalHeight * top,
    cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);
  const cropUrl = crop ? canvas.toDataURL('image/png') : null;
  const frame = context.getImageData(0, 0, canvas.width, canvas.height);
  const input = new Uint8ClampedArray(frame.data);
  const target = new Uint8ClampedArray(input);
  const histogram = new Uint32Array(256);
  const values = new Uint8Array(input.length / 4);
  for (let pixel = 0; pixel < values.length; pixel++) {
    const i = pixel * 4;
    const value = Math.round(.2126 * input[i] + .7152 * input[i + 1] + .0722 * input[i + 2]);
    values[pixel] = value;
    histogram[value]++;
  }

  let low = 0, high = 255, count = 0;
  while (low < 255 && (count += histogram[low]) < values.length * .04) low++;
  count = 0;
  while (high > low && (count += histogram[high]) < values.length * .04) high--;
  const base = crop ? smoothLuminance(values, canvas.width, canvas.height) : null;
  const contrast = Math.min(1.65, 215 / Math.max(1, high - low));
  const midpoint = (high + low) / 2;

  for (let pixel = 0; pixel < values.length; pixel++) {
    const i = pixel * 4;
    const light = values[pixel];
    const rowStart = Math.floor(pixel / canvas.width) * canvas.width;
    const rowEnd = rowStart + canvas.width - 1;
    const surrounding = (
      values[Math.max(rowStart, pixel - 1)] + values[Math.min(rowEnd, pixel + 1)] +
      values[pixel < canvas.width ? pixel : pixel - canvas.width] +
      values[pixel + canvas.width >= values.length ? pixel : pixel + canvas.width]
    ) / 4;
    const detail = clamp((light - surrounding) * .45, -7, 7);
    const adjusted = base
      ? swordTone(light, base[pixel], (pixel % canvas.width) / canvas.width, Math.floor(pixel / canvas.width) / canvas.height)
      : clamp(132 + (light - midpoint) * contrast + detail, 14, 244);
    for (let channel = 0; channel < 3; channel++) {
      target[i + channel] = adjusted + (input[i + channel] - light) * (crop ? 1.03 : 1.12);
    }
  }

  return { context, frame, input, target, low, high, cropUrl };
}

// Average pixel blocks before plotting to avoid aliasing in the surface preview.
function sampleLuminance(rgba, width, height, columns, rows) {
  const grid = new Float32Array(columns * rows);
  for (let row = 0; row < rows; row++) {
    const top = Math.floor(row * height / rows);
    const bottom = Math.floor((row + 1) * height / rows);
    for (let column = 0; column < columns; column++) {
      const left = Math.floor(column * width / columns);
      const right = Math.floor((column + 1) * width / columns);
      let sum = 0;
      for (let y = top; y < bottom; y++) {
        for (let x = left; x < right; x++) {
          const i = (y * width + x) * 4;
          sum += .2126 * rgba[i] + .7152 * rgba[i + 1] + .0722 * rgba[i + 2];
        }
      }
      grid[row * columns + column] = sum / ((right - left) * (bottom - top));
    }
  }
  return grid;
}

function drawLuminanceSurface(canvas, source, target, columns, rows, strength) {
  const context = canvas.getContext('2d');
  context.setTransform(canvas.width/360,0,0,canvas.height/246,0,0);
  const project = (x, y, light) => [106 + x * 222 - y * 78, 209 + x * 15 - y * 67 - light / 255 * 114];
  const lightAt = (column, row) => {
    const index = row * columns + column;
    return source[index] + (target[index] - source[index]) * strength;
  };
  const point = (column, row, light) => project(column / (columns - 1), row / (rows - 1), light);

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.beginPath();
  context.moveTo(...project(0, 0, 0));
  context.lineTo(...project(1, 0, 0));
  context.lineTo(...project(1, 1, 0));
  context.lineTo(...project(0, 1, 0));
  context.closePath();
  context.fillStyle = '#edf1f6';
  context.fill();
  context.fillStyle = '#3d3932';
  context.strokeStyle = '#9e9486';
  context.font = '12px "Microsoft YaHei", sans-serif';
  context.textAlign = 'right';
  context.textBaseline = 'middle';
  for (const mark of [0, 64, 128, 192, 255]) {
    const [x, y] = project(0, 1, mark);
    context.beginPath();
    context.moveTo(x - 4, y);
    context.lineTo(x, y);
    context.lineTo(...project(1, 1, mark));
    context.stroke();
    context.fillText(String(mark), x - 7, y);
  }
  context.beginPath();
  context.moveTo(...project(0, 1, 255));
  context.lineTo(...project(0, 1, 0));
  context.lineTo(...project(0, 0, 0));
  context.lineTo(...project(1, 0, 0));
  context.stroke();

  for (let row = rows - 2; row >= 0; row--) {
    for (let column = columns - 2; column >= 0; column--) {
      const a = lightAt(column, row);
      const b = lightAt(column + 1, row);
      const c = lightAt(column + 1, row + 1);
      const d = lightAt(column, row + 1);
      const color = brightnessColors[clamp(Math.round((a + b + c + d) / 4), 0, 255)];
      context.beginPath();
      context.moveTo(...point(column, row, a));
      context.lineTo(...point(column + 1, row, b));
      context.lineTo(...point(column + 1, row + 1, c));
      context.lineTo(...point(column, row + 1, d));
      context.closePath();
      context.fillStyle = `rgb(${color.join(',')})`;
      context.fill();
      context.strokeStyle = 'rgba(32,40,52,.16)';
      context.lineWidth = .65;
      context.stroke();
    }
  }
  context.fillStyle = '#3d3932';
  context.lineWidth = 1;
  context.textAlign = 'center';
  context.fillText('照片横向', 222, 236);
  context.fillText('照片纵向', 45, 184);
  context.fillText('亮度', 30, 16);
}

for (const lab of document.querySelectorAll('.media-lab')) {
  const original = lab.querySelector('.lab-original');
  const canvas = lab.querySelector('.lab-enhanced');
  const strength = lab.querySelector('[data-lab-strength]');
  if (!strength || !original || !canvas) continue;
  const output = lab.querySelector('.lab-controls output');
  const status = lab.querySelector('.lab-result');
  const meter=document.createElement('p');
  meter.className='tone-meter';
  lab.querySelector('.lab-method').before(meter);
  function spread(grid){
    let sum=0,square=0;
    for (const value of grid) {sum+=value;square+=value*value}
    return Math.sqrt(Math.max(0,square/grid.length-(sum/grid.length)**2)).toFixed(1);
  }
  const [sourceSurface, resultSurface] = lab.querySelectorAll('.lab-plot');
  const surfaceStrength = lab.querySelector('[data-surface-strength]');
  const columns = 68;
  const rows = 44;
  let pixels;
  let animation;

  let syncProbe;
  function renderLab() {
    const { context, frame, input, target } = pixels;
    const amount = Number(strength.value) / 100;
    for (let i = 0; i < input.length; i += 4) {
      frame.data[i] = input[i] + (target[i] - input[i]) * amount;
      frame.data[i + 1] = input[i + 1] + (target[i + 1] - input[i + 1]) * amount;
      frame.data[i + 2] = input[i + 2] + (target[i + 2] - input[i + 2]) * amount;
    }
    context.putImageData(frame, 0, 0);
    const before=pixels.sourceGrid;
    const now=amount===0 ? before : sampleLuminance(frame.data, canvas.width, canvas.height, columns, rows);
    meter.textContent='亮度标准差（68 × 44 网格）　原照 '+spread(before)+'　当前 '+spread(now);
    if (amount === 0) {
      const plotContext = resultSurface.getContext('2d');
      plotContext.clearRect(0, 0, resultSurface.width, resultSurface.height);
      plotContext.drawImage(sourceSurface, 0, 0, 360, 246);
    } else {
      drawLuminanceSurface(resultSurface, before, now, columns, rows, 1);
    }
    syncProbe?.(before, now);
  }

  function updateLab() {
    output.value = strength.value + '%';
    surfaceStrength.value = output.value;
    cancelAnimationFrame(animation);
    animation = requestAnimationFrame(renderLab);
  }

  strength.addEventListener('input', updateLab);

  lab.addEventListener('toggle', async () => {
    if (!lab.open || original.hasAttribute('src')) return;
    original.src = lab.dataset.source;
    status.textContent = '正在浏览器中处理图像…';
    try {
      await original.decode();
      const crop = lab.dataset.crop?.split(',').map(Number);
      pixels = labPixels(canvas, original, crop);
      if (pixels.cropUrl) {
        original.src = pixels.cropUrl;
        await original.decode();
      }
      pixels.sourceGrid = sampleLuminance(pixels.input, canvas.width, canvas.height, columns, rows);
      pixels.targetGrid = sampleLuminance(pixels.target, canvas.width, canvas.height, columns, rows);
      for (const plot of [sourceSurface,resultSurface]) {
        plot.width=720;
        plot.height=492;
        plot.getContext('2d').setTransform(2,0,0,2,0,0);
      }
      drawLuminanceSurface(sourceSurface, pixels.sourceGrid, pixels.targetGrid, columns, rows, 0);
      if (!syncProbe) {
        syncProbe = setupProbe(lab,columns,rows);
        const surface=lab.querySelector('.lab-surfaces');
        const bench=document.createElement('div');
        const panel=document.createElement('div');
        bench.className='lab-bench';
        panel.className='lab-panel';
        surface.before(bench);
        panel.append(lab.querySelector(':scope > p'),lab.querySelector('.lab-controls'),
          surface.querySelector('.probe-tools'));
        bench.append(panel,surface);
        bench.append(surface.querySelector('.probe-info'),surface.querySelector('.lab-surface-scale'),
          surface.querySelector('p'),lab.querySelector('.lab-process'));
      }
      renderLab();
      lab.querySelector('.lab-controls').hidden = false;
      lab.querySelector('.lab-surfaces').hidden = false;
      status.hidden=true;
      status.textContent = `处理尺寸 ${canvas.width} × ${canvas.height}。亮度第 4 与第 96 百分位为 ${pixels.low}、${pixels.high}。`;
    } catch {
      original.removeAttribute('src');
      status.hidden=false;
      status.textContent = '处理失败。合上后重新展开可重试。';
    }
  });
}

// QR links, including links to a section that was opened and then collapsed.
function openLinkedDetails() {
  const section = document.getElementById(location.hash.slice(1));
  if (section?.matches('details')) {
    section.open = true;
    requestAnimationFrame(()=>section.scrollIntoView({behavior:'instant'}));
  }
}
document.addEventListener('click',event=>{
  const link=event.target.closest('a[href^="#"]');
  if (!link || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if(link.hash===location.hash) openLinkedDetails();
});
document.querySelector('[data-start-detail]')?.addEventListener('click', event => {
  event.preventDefault();
  document.querySelector('#feast-detail [data-find]')?.click();
});
window.addEventListener('hashchange', openLinkedDetails);
openLinkedDetails();
if(location.hash==='#feast-detail') document.querySelector('[data-start-detail]').click();

const form = document.querySelector('#ask-form');
const field = document.querySelector('#ask-input');
const answer = document.querySelector('#answer');
const api = document.documentElement.dataset.guideApi || (document.documentElement.dataset.publishMode === 'static' ? '' : '/api/ask');
let request;
let guideState = {};
const memoryKey='han-guide-tab-v1';
try { guideState=JSON.parse(sessionStorage.getItem(memoryKey)||'{}')||{}; } catch {}
const guidePanel = document.querySelector('#guide');
const guideLauncher = document.querySelector('#guide-launcher');
const closeGuide = document.querySelector('#close-guide');
const visual = window.visualViewport;
const guideNav = document.querySelector('.masthead a[href="#guide"]');
const narrowGuide = matchMedia('(max-width: 1179px)');
let guideTrigger = guideLauncher;
let exhibitPrefix = '';

function showLatestAnswer() {
  const latest = answer.lastElementChild;
  if (!latest || guidePanel.hidden) return;
  answer.scrollTop = answer.scrollHeight;
  // Start at the beginning of a long answer.
  const offset = latest.getBoundingClientRect().top - answer.getBoundingClientRect().top;
  if (offset < 0) answer.scrollTop += offset - 8;
}

function adjustGuideViewport() {
  if (!visual) return;
  guidePanel.style.setProperty('--guide-screen-height', visual.height + 'px');
  guidePanel.style.setProperty('--guide-keyboard-inset', Math.max(0, innerHeight - visual.height - visual.offsetTop) + 'px');
}

function setGuideOpen(open, focus) {
  guidePanel.hidden = !open;
  document.body.classList.toggle('guide-open', open);
  guideLauncher.setAttribute('aria-expanded', String(open));
  guideNav?.setAttribute('aria-expanded', String(open));
  if (open) {
    adjustGuideViewport();
    showLatestAnswer();
    if (focus) closeGuide.focus({ preventScroll: true });
  } else {
    if (field.value === exhibitPrefix) field.value = '';
    exhibitPrefix = '';
    if (focus) {
      const target = guideTrigger.getClientRects().length ? guideTrigger : guideNav;
      target?.focus({ preventScroll: true });
    }
  }
}

guideLauncher.hidden = false;
closeGuide.hidden = false;
guidePanel.classList.add('guide-dock-ready');
setGuideOpen(location.hash === '#guide', false);

guideLauncher.addEventListener('click', () => {
  guideTrigger = guideLauncher;
  setGuideOpen(true, true);
});
guidePanel.querySelector('a[href="#guide-info"]').addEventListener('click',()=>setGuideOpen(false,false));
closeGuide.addEventListener('click', () => setGuideOpen(false, true));
for (const link of document.querySelectorAll('a[href="#guide"]')) {
  link.addEventListener('click', event => {
    event.preventDefault();
    const exhibitTitle = link.dataset.guideExhibit;
    if (!exhibitTitle && !guidePanel.hidden) {
      setGuideOpen(false, false);
      return;
    }
    guideTrigger = link;
    setGuideOpen(true, true);
    if (!exhibitTitle) return;
    const untouched = !field.value.trim() || field.value === exhibitPrefix;
    exhibitPrefix = '关于《' + exhibitTitle + '》，';
    if (untouched) field.value = exhibitPrefix;
    field.setSelectionRange(field.value.length, field.value.length);
    if (!narrowGuide.matches) field.focus({ preventScroll: true });
    // Keep the chosen stone above the conversation.
    const image = link.closest('.exhibit')?.querySelector('.viewport');
    if (image) {
      const top = document.querySelector('.masthead')?.getBoundingClientRect().bottom || 0;
      window.scrollBy({ top: image.getBoundingClientRect().top - top - 8, behavior: 'instant' });
    }
  });
}
window.addEventListener('hashchange', () => {
  if (location.hash === '#guide') setGuideOpen(true, false);
  else if (!guidePanel.hidden && narrowGuide.matches) setGuideOpen(false, false);
});
document.querySelector('.masthead')?.addEventListener('click', event => {
  if (narrowGuide.matches && !guidePanel.hidden && event.target.closest('a:not([href="#guide"])')) {
    setGuideOpen(false, false);
  }
});
visual?.addEventListener('resize', adjustGuideViewport);
visual?.addEventListener('scroll', adjustGuideViewport);
guidePanel.addEventListener('keydown', event => {
  if (event.key === 'Escape') setGuideOpen(false, true);
});

const clearChat = document.querySelector('#clear-chat');
const examples = [...document.querySelectorAll('.examples button')];
const sendButtons = [...form.querySelectorAll('button[type=submit]'), ...examples];
const storageKey = 'shishangyouhan-guide-chat-v1';
const maxTurns = 24;
let turns = loadTurns();

function loadTurns() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (!Array.isArray(saved)) return [];
    return saved.filter(turn => turn && typeof turn.question === 'string' &&
      typeof turn.answer === 'string' && typeof turn.label === 'string').slice(-maxTurns);
  } catch {
    return [];
  }
}

function saveTurns() {
  try {
    if (turns.length) localStorage.setItem(storageKey, JSON.stringify(turns));
    else localStorage.removeItem(storageKey);
  } catch {
    // The current page still supports chat when browser storage is unavailable.
  }
}

function addBubble(role, label, content, sources = [], traceId) {
  const bubble = document.createElement('article');
  bubble.className = 'chat-message chat-' + role;
  const heading = document.createElement('div');
  heading.className = 'chat-label';
  heading.textContent = label;
  const text = document.createElement('p');
  text.textContent = content;
  if (role === 'assistant' && sources.length) {
    const main = content.split('\n').filter(line => !sources.some(s => line.includes(s.href))).join('\n').replace(/(?:资料来源|参考来源|参考资料)[：:]?\s*$/,'').trim();
    if (main) text.textContent = main;
  }
  bubble.append(heading, text);
  for (const source of findGuideSources(sources)) {
    const link = document.createElement('a');
    link.textContent = source.label;
    link.href = source.href;
    if(source.href.startsWith('#')) {
      link.addEventListener('click',()=>setGuideOpen(false,false));
    } else {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    bubble.append(link);
  }
  if (typeof traceId === 'string' && /^[a-f0-9-]{36}$/i.test(traceId)) {
    const trace = document.createElement('small');
    trace.textContent = '追踪号 ' + traceId.slice(0, 8);
    bubble.append(trace);
  }
  if (role === 'assistant') {
    const lab = sources.find(s=>s.href==='#aq-lab'||s.href==='#feast-lab');
    const clue =
      /项庄/.test(content)&&/飞剑跳丸/.test(content) ? ['#compare-swords','两石对读'] :
      lab ? [lab.href,'看亮度曲面'] :
      /铭文增强|补写|补字/.test(content) ? ['#aq-inscription','对读铭文'] :
      !sources.length ? null :
      /飞剑跳丸/.test(content) ? ['#read-dance','看百戏里的飞剑'] :
      /鸠车|牵绳/.test(content) ? ['#read-cart','看牵绳和车轮'] :
      /项伯|项庄/.test(content) ? ['#read-guard','看席间站位'] :
      /年甫|五岁/.test(content) ? ['#read-age','看铭文出处'] :
      /许阿瞿/.test(content) ? ['#read-name','看名字的位置'] : null;
    if (clue) {
      for(const a of bubble.querySelectorAll('a'))if(a.getAttribute('href')===clue[0])a.remove();
      const jump = document.createElement('a');
      jump.href = clue[0];
      jump.textContent = clue[1] + ' →';
      jump.className = 'clue-link';
      jump.addEventListener('click', () => setGuideOpen(false, false));
      text.after(jump);
    }
  }
  const follow = role === 'assistant' && text.textContent.match(/^还可以问：(.+)$/m);
  if (follow) {
    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'ask-catalog retry-guide';
    next.textContent = '接着问 · ' + follow[1];
    next.addEventListener('click', () => {
      if (request) return;
      field.value = follow[1];
      form.requestSubmit();
    });
    text.textContent = text.textContent.replace(follow[0], '').trimEnd();
    bubble.append(next);
  }
  answer.append(bubble);
}

function renderTurns(pending) {
  answer.hidden = !turns.length && !pending;
  clearChat.hidden = answer.hidden;
  answer.replaceChildren();
  for (const turn of turns) {
    addBubble('user', '你', turn.question);
    addBubble('assistant', turn.label, turn.answer, turn.sources, turn.traceId);
  }
  if (pending) {
    addBubble('user', '你', pending.question);
    addBubble('assistant chat-pending', pending.label, '正在生成回复…');
  } else if (turns.at(-1)?.retryable) {
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'ask-catalog retry-guide';
    retry.textContent = '重新提问';
    retry.addEventListener('click', () => {
      if (!field.value.trim() || field.value === exhibitPrefix) field.value = turns.at(-1).question;
      field.focus({ preventScroll: true });
      field.setSelectionRange(field.value.length, field.value.length);
    });
    answer.lastElementChild.append(retry);
  }
  showLatestAnswer();
}

function setSending(sending) {
  for (const button of sendButtons) button.disabled = sending;
}

clearChat.addEventListener('click', () => {
  request?.abort();
  request = undefined;
  turns = [];
  guideState = {};
  try {sessionStorage.removeItem(memoryKey)} catch {}
  saveTurns();
  renderTurns();
  setSending(false);
  field.value = '';
  field.focus();
});

renderTurns();

function findGuideSources(sources) {
  if (!Array.isArray(sources)) return [];
  return sources.flatMap(source => {
    if (!source || typeof source.href !== 'string' || typeof source.label !== 'string') return [];
    try {
      if(['#aq-inscription','#media-methods','#aq-lab','#feast-lab'].includes(source.href))return [source];
      const url = new URL(source.href, location.href);
      return /^https?:$/.test(url.protocol) ? [{ href: url.href, label: source.label }] : [];
    } catch {
      return [];
    }
  });
}

async function askDeepSeek(question, history, signal) {
  if (!api) return { fallbackReason: 'unconfigured' };
  const upstream = new AbortController();
  const abort = () => upstream.abort();
  const timer = setTimeout(abort, 23000);
  signal.addEventListener('abort', abort, { once: true });

  try {
    const response = await fetch(api, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ question, history }),
      signal: upstream.signal
    });
    if (!response.ok) return { fallbackReason: response.status === 429 ? 'local_rate_limit' : 'backend_http' };
    const result = await response.json();
    const sources = findGuideSources(result?.sources);
    if (result?.mode !== 'deepseek' || typeof result.answer !== 'string' || !result.answer.trim() ||
        typeof result.responseId !== 'string' || !result.responseId || typeof result.model !== 'string' || !result.model) {
      return { fallbackReason: result?.fallbackReason || 'invalid_response', traceId: result?.traceId };
    }
    return { answer: result.answer, sources, mode: 'deepseek', model: result.model };
  } catch {
    return { fallbackReason: upstream.signal.aborted ? 'request_timeout' : 'browser_network' };
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', abort);
  }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const question = field.value.trim();
  if (!question || request) return;
  if (question === exhibitPrefix) {
    field.focus({ preventScroll: true });
    return;
  }
  if (narrowGuide.matches) field.blur();
  const current = new AbortController();
  request = current;
  const wantsDeepSeek = document.documentElement.dataset.publishMode !== 'static'
    && event.submitter?.dataset.askMode !== 'catalog';
  const history = turns.filter(turn => turn.mode === 'deepseek').slice(-4)
    .flatMap(turn => [
      { role: 'user', content: turn.question },
      { role: 'assistant', content: turn.answer }
    ]);
  field.value = '';
  setSending(true);
  renderTurns({ question, label: wantsDeepSeek ? 'DeepSeek' : '汉画导览' });
  let result;
  let fallbackReason;
  let traceId;
  try {
    const remote = wantsDeepSeek ? await askDeepSeek(question, history, current.signal) : null;
    fallbackReason = remote?.fallbackReason;
    traceId = remote?.traceId;
    result = remote?.mode === 'deepseek' ? remote : null;
    if (current.signal.aborted) return;
    if (!result) {
      result = await reply(question, guideState);
      if (!current.signal.aborted) {
        guideState = result.state;
        try {sessionStorage.setItem(memoryKey,JSON.stringify(guideState))} catch {}
      }
    }
  } catch {
    result = { mode: 'error', answer: '资料暂时无法读取，可以重试或查看藏品介绍。', sources: [] };
  } finally {
    if (request === current) {
      request = undefined;
      setSending(false);
    }
  }
  if (current.signal.aborted) return;
  const failureLabels = {
    upstream_timeout: 'DeepSeek 响应超时',
    request_timeout: '模型请求等待超时',
    local_rate_limit: '请求太频繁，请稍后重试',
    provider_rate_limit: 'DeepSeek 正在限流',
    upstream_http: 'DeepSeek 服务暂不可用',
    upstream_network: '服务端暂时无法连到 DeepSeek',
    backend_http: '问答服务暂不可用',
    browser_network: '当前网络暂时无法连接问答服务',
    invalid_response: 'DeepSeek 回答格式异常',
    unconfigured: 'DeepSeek 尚未配置'
  };
  const label = result.mode === 'deepseek' ? 'DeepSeek · ' + result.model
    : wantsDeepSeek ? (failureLabels[fallbackReason] || 'DeepSeek 未返回答复') + ' · 馆藏资料' : '汉画导览';
  turns = [...turns, { question, answer: result.answer, label, sources: findGuideSources(result.sources), mode: result.mode, traceId, retryable: wantsDeepSeek && result.mode !== 'deepseek' }].slice(-maxTurns);
  saveTurns();
  renderTurns();
});

for (const example of examples) example.addEventListener('click', () => {
  field.value = example.textContent;
  form.requestSubmit();
});

// === Optimization Pass: Reading Progress, Active Nav & Back-to-Top ===
const masthead = document.querySelector('.masthead');
const updateHeader = () => document.documentElement.style.setProperty('--topbar',masthead.offsetHeight+'px');
updateHeader();
new ResizeObserver(updateHeader).observe(masthead);
const backToTop = document.querySelector('#back-to-top');
const navLinks = [...document.querySelectorAll('.masthead nav a[href^="#"]:not([href="#guide"])')];
let scrollTicking = false;

function updateScrollUI() {
  scrollTicking = false;
  const scrollY = window.scrollY;
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const progress = clamp(scrollY / maxScroll, 0, 1);
  masthead?.style.setProperty('--read-progress', progress.toFixed(4));
  masthead?.classList.toggle('is-scrolled', scrollY > 12);
  if (backToTop) backToTop.hidden = scrollY < 480;
}

window.addEventListener('scroll', () => {
  if (!scrollTicking) {
    scrollTicking = true;
    requestAnimationFrame(updateScrollUI);
  }
}, { passive: true });
updateScrollUI();

backToTop?.addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

if ('IntersectionObserver' in window && navLinks.length) {
  const sections = navLinks
    .map(link => document.getElementById(link.getAttribute('href').slice(1)))
    .filter(Boolean);
  function activeSection(){
    const y = masthead.offsetHeight + innerHeight * .14;
    const current = sections.find(section=>{
      const r=section.getBoundingClientRect();
      return r.top<=y && r.bottom>=y;
    });
    for (const link of navLinks) {
      const selected = link.hash==='#'+current?.id;
      link.classList.toggle('is-active',selected);
      if(selected) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    }
  }
  const observer = new ResizeObserver(activeSection);
  for (const section of sections) observer.observe(section);
  document.addEventListener('scroll',activeSection,{passive:true});
  activeSection();
}

for (const stage of document.querySelectorAll('.shadow-play')) {
  let loading=false;
  const load=async()=>{
    if(!stage.open||loading) return;
    loading=true;
    const status=stage.querySelector('.stage-load');
    status.textContent='正在准备影偶…';
    try {
      const {initTheatre}=await import('./theatre.js?v=curtain-14');
      await initTheatre(stage);
    } catch {
      loading=false;
      status.hidden=false;
      status.textContent='影偶暂时没有载入。';
      const retry=document.createElement('button');
      retry.type='button';
      retry.textContent='重新载入';
      retry.onclick=load;
      status.append(retry);
    }
  };
  stage.addEventListener('toggle',load);
  load();
}
