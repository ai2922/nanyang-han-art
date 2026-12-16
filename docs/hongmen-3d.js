import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';

const CAMERA_PRESETS = {
  front:   { pos: [0, 0.35, 6.2],   target: [0, 0, 0] },
  sword:   { pos: [0.05, 0.15, 2.5], target: [0.05, 0.05, 0.1] },
  xiangyu: { pos: [2.7, 0.3, 2.7],  target: [2.1, -0.05, 0.1] },
  liubang: { pos: [1.1, 0.25, 2.6], target: [1.05, -0.05, 0.1] },
  angle:   { pos: [-4.6, 1.4, 3.8], target: [0, 0, 0] }
};

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('无法加载石刻纹理：' + src));
    img.src = src;
  });
}

function buildReliefMaps(rubbingImg, w = 512, h = 204) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(rubbingImg, 0, 0, w, h);
  const src = ctx.getImageData(0, 0, w, h).data;

  // Extract grayscale luminance and normalize contrast
  const raw = new Float32Array(w * h);
  let minV = 255, maxV = 0;
  for (let i = 0; i < w * h; i++) {
    const idx = i * 4;
    const lum = 0.299 * src[idx] + 0.587 * src[idx + 1] + 0.114 * src[idx + 2];
    raw[i] = lum;
    if (lum < minV) minV = lum;
    if (lum > maxV) maxV = lum;
  }
  const span = Math.max(1, maxV - minV);
  for (let i = 0; i < raw.length; i++) {
    // Invert or emphasize bright carved regions (in rubbing, dark ink = raised surface, white = incised lines)
    const norm = (raw[i] - minV) / span;
    // Raised stone figures correspond to darker ink areas in rubbing -> invert so figures stand proud
    raw[i] = Math.pow(1 - norm, 0.85);
  }

  // Light 3x3 box blur to remove paper grain noise while keeping crisp carved edges
  const height = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0, cnt = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = Math.max(0, Math.min(h - 1, y + dy));
        for (let dx = -1; dx <= 1; dx++) {
          const nx = Math.max(0, Math.min(w - 1, x + dx));
          sum += raw[ny * w + nx];
          cnt++;
        }
      }
      height[y * w + x] = sum / cnt;
    }
  }

  // Build displacement canvas texture
  const dispCanvas = document.createElement('canvas');
  dispCanvas.width = w;
  dispCanvas.height = h;
  const dCtx = dispCanvas.getContext('2d');
  const dImg = dCtx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const v = Math.max(0, Math.min(255, Math.round(height[i] * 255)));
    dImg.data[i * 4] = dImg.data[i * 4 + 1] = dImg.data[i * 4 + 2] = v;
    dImg.data[i * 4 + 3] = 255;
  }
  dCtx.putImageData(dImg, 0, 0);

  // Build Sobel normal map for crisp raking-light shadows
  const normCanvas = document.createElement('canvas');
  normCanvas.width = w;
  normCanvas.height = h;
  const nCtx = normCanvas.getContext('2d');
  const nImg = nCtx.createImageData(w, h);
  const strength = 3.2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const l = height[y * w + Math.max(0, x - 1)];
      const r = height[y * w + Math.min(w - 1, x + 1)];
      const t = height[Math.max(0, y - 1) * w + x];
      const b = height[Math.min(h - 1, y + 1) * w + x];
      const dx = (l - r) * strength;
      const dy = (t - b) * strength;
      const dz = 1.0;
      const len = Math.hypot(dx, dy, dz);
      const idx = (y * w + x) * 4;
      nImg.data[idx]     = Math.round(((dx / len) * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const dispTex = new THREE.CanvasTexture(dispCanvas);
  const normTex = new THREE.CanvasTexture(normCanvas);
  dispTex.needsUpdate = true;
  normTex.needsUpdate = true;
  return { dispTex, normTex };
}

export async function initHongmen3D(container) {
  const canvasWrap = container.querySelector('.scene3d-stage');
  const labelsLayer = container.querySelector('.scene3d-labels');
  const statusEl = container.querySelector('.scene3d-status');

  const [stoneImg, rubbingImg] = await Promise.all([
    loadImage('./media/feast.webp'),
    loadImage('./media/feast-rubbing.webp')
  ]);

  const stoneTex = new THREE.Texture(stoneImg);
  stoneTex.colorSpace = THREE.SRGBColorSpace;
  stoneTex.anisotropy = 8;
  stoneTex.needsUpdate = true;

  const rubbingTex = new THREE.Texture(rubbingImg);
  rubbingTex.colorSpace = THREE.SRGBColorSpace;
  rubbingTex.anisotropy = 8;
  rubbingTex.needsUpdate = true;

  const { dispTex, normTex } = buildReliefMaps(rubbingImg, 560, 224);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x161412);

  const width = canvasWrap.clientWidth || 800;
  const height = canvasWrap.clientHeight || 440;

  const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
  camera.position.set(...CAMERA_PRESETS.front.pos);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  canvasWrap.append(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.minDistance = 1.8;
  controls.maxDistance = 12;
  controls.target.set(...CAMERA_PRESETS.front.target);
  controls.update();

  // Museum gallery lighting: subtle ambient + strong raking spotlight
  scene.add(new THREE.AmbientLight(0xd9ccb8, 0.38));

  const fillLight = new THREE.DirectionalLight(0xa8b8cc, 0.32);
  fillLight.position.set(-4, -2, 4);
  scene.add(fillLight);

  const rakingLight = new THREE.DirectionalLight(0xffe7c4, 2.2);
  rakingLight.position.set(4.5, 2.8, 3.2);
  scene.add(rakingLight);

  // Carved stone slab group (aspect ratio 2.5 : 1 matching feast.webp 2240x896)
  const slabW = 6.2;
  const slabH = 2.48;
  const slabD = 0.42;

  const slabGroup = new THREE.Group();
  scene.add(slabGroup);

  // Thick stone backing block (sides & back)
  const sideMat = new THREE.MeshStandardMaterial({
    color: 0x5c554c,
    roughness: 0.94,
    metalness: 0.04
  });
  const backing = new THREE.Mesh(new THREE.BoxGeometry(slabW, slabH, slabD), sideMat);
  backing.position.z = -slabD / 2;
  slabGroup.add(backing);

  // High-resolution displaced front relief surface
  const reliefGeo = new THREE.PlaneGeometry(slabW, slabH, 280, 112);
  const reliefMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    displacementMap: dispTex,
    displacementScale: 0.16,
    normalMap: normTex,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughness: 0.84,
    metalness: 0.06
  });
  const reliefMesh = new THREE.Mesh(reliefGeo, reliefMat);
  reliefMesh.position.z = 0.002;
  slabGroup.add(reliefMesh);

  // Subtle museum display plinth under the stone
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(slabW + 0.5, 0.24, 1.15),
    new THREE.MeshStandardMaterial({ color: 0x262320, roughness: 0.9, metalness: 0.05 })
  );
  plinth.position.set(0, -slabH / 2 - 0.12, -0.15);
  slabGroup.add(plinth);

  // Figure 3D labels projected directly onto the carved relief
  const figureSpecs = [
    { name: '仆从', role: '垂手侍立', u: 0.10, v: 0.72 },
    { name: '仆从', role: '屈膝侍立', u: 0.20, v: 0.72 },
    { name: '项伯', role: '拱手欲起', u: 0.34, v: 0.74 },
    { name: '项庄', role: '扬臂舞剑', u: 0.51, v: 0.78 },
    { name: '刘邦', role: '戴冠拱手', u: 0.67, v: 0.74 },
    { name: '项羽', role: '按剑跪坐', u: 0.86, v: 0.74 }
  ];

  const figures = figureSpecs.map(spec => {
    const tag = document.createElement('div');
    tag.className = 'scene3d-tag';
    tag.innerHTML = `<strong>${spec.name}</strong><span>${spec.role}</span>`;
    labelsLayer.append(tag);
    return {
      tag,
      worldPos: new THREE.Vector3((spec.u - 0.5) * slabW, (spec.v - 0.5) * slabH + 0.35, 0.22)
    };
  });

  // Mode switcher: stone / sculpture (clay/stone relief) / rubbing
  function setMaterialMode(mode) {
    if (mode === 'stone') {
      reliefMat.map = stoneTex;
      reliefMat.color.setHex(0xffffff);
      reliefMat.roughness = 0.84;
    } else if (mode === 'clay') {
      reliefMat.map = null;
      reliefMat.color.setHex(0xd6cbb8);
      reliefMat.roughness = 0.72;
    } else if (mode === 'rubbing') {
      reliefMat.map = rubbingTex;
      reliefMat.color.setHex(0xffffff);
      reliefMat.roughness = 0.9;
    }
    reliefMat.needsUpdate = true;
    for (const btn of container.querySelectorAll('[data-3d-mat]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset['3dMat'] === mode));
    }
  }

  for (const btn of container.querySelectorAll('[data-3d-mat]')) {
    btn.addEventListener('click', () => setMaterialMode(btn.dataset['3dMat']));
  }

  // Camera presets
  let camAnim = null;
  function goPreset(key) {
    const preset = CAMERA_PRESETS[key];
    if (!preset) return;
    camAnim = {
      startPos: camera.position.clone(),
      endPos: new THREE.Vector3(...preset.pos),
      startTarget: controls.target.clone(),
      endTarget: new THREE.Vector3(...preset.target),
      t: 0
    };
    for (const btn of container.querySelectorAll('[data-3d-view]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset['3dView'] === key));
    }
  }

  for (const btn of container.querySelectorAll('[data-3d-view]')) {
    btn.addEventListener('click', () => goPreset(btn.dataset['3dView']));
  }

  const toggleLabelsBtn = container.querySelector('[data-3d-labels]');
  let showLabels = true;
  toggleLabelsBtn?.addEventListener('click', () => {
    showLabels = !showLabels;
    labelsLayer.hidden = !showLabels;
    toggleLabelsBtn.setAttribute('aria-pressed', String(showLabels));
  });

  controls.addEventListener('start', () => { camAnim = null; });

  const resizeObserver = new ResizeObserver(() => {
    const w = canvasWrap.clientWidth;
    const h = canvasWrap.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });
  resizeObserver.observe(canvasWrap);

  const projVec = new THREE.Vector3();
  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;

    // Gentle museum raking spotlight sweep to reveal stone carving depth
    const lightAngle = Math.sin(elapsed * 0.45) * 1.15;
    rakingLight.position.set(Math.sin(lightAngle) * 6.0, 2.6 + Math.cos(elapsed * 0.35) * 0.8, 3.0);

    if (camAnim) {
      camAnim.t = Math.min(1, camAnim.t + dt * 2.4);
      const ease = 1 - Math.pow(1 - camAnim.t, 3);
      camera.position.lerpVectors(camAnim.startPos, camAnim.endPos, ease);
      controls.target.lerpVectors(camAnim.startTarget, camAnim.endTarget, ease);
      if (camAnim.t >= 1) camAnim = null;
    }

    controls.update();
    renderer.render(scene, camera);

    if (showLabels) {
      const w = canvasWrap.clientWidth;
      const h = canvasWrap.clientHeight;
      for (const fig of figures) {
        projVec.copy(fig.worldPos).project(camera);
        const visible = projVec.z < 1 && projVec.x >= -1.05 && projVec.x <= 1.05 && projVec.y >= -1.05 && projVec.y <= 1.05;
        fig.tag.hidden = !visible;
        if (visible) {
          fig.tag.style.left = `${(projVec.x * 0.5 + 0.5) * w}px`;
          fig.tag.style.top = `${(-projVec.y * 0.5 + 0.5) * h}px`;
        }
      }
    }
  }

  if (statusEl) statusEl.textContent = '左键拖动 360° 环视石刻 · 滚轮缩放 · 侧光自动掠过石面以呈现立体起伏';
  animate();
}
