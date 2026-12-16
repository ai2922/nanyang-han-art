import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';

const CAMERA_PRESETS = {
  front:   { pos: [0, 0.25, 6.1],    target: [0, 0, 0] },
  sword:   { pos: [0.05, 0.12, 2.35], target: [0.05, 0.04, 0.1] },
  xiangyu: { pos: [2.55, 0.22, 2.55], target: [2.15, -0.05, 0.1] },
  liubang: { pos: [1.05, 0.2, 2.45],  target: [1.05, -0.05, 0.1] },
  angle:   { pos: [-4.2, 1.15, 3.6],  target: [0, 0, 0] }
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

function buildReliefMaps(rubbingImg, w = 1024, h = 410) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(rubbingImg, 0, 0, w, h);
  const src = ctx.getImageData(0, 0, w, h).data;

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
    const norm = (raw[i] - minV) / span;
    raw[i] = Math.pow(1 - norm, 0.85);
  }

  // Smooth noise slightly for clean stone micro-topography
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

  // Sobel normal map for crisp RTI raking-light response
  const normCanvas = document.createElement('canvas');
  normCanvas.width = w;
  normCanvas.height = h;
  const nCtx = normCanvas.getContext('2d');
  const nImg = nCtx.createImageData(w, h);
  const strength = 4.2;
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
  const lightPad = container.querySelector('.rti-light-pad');
  const lightDot = container.querySelector('.rti-light-dot');
  const depthSlider = container.querySelector('[data-3d-depth]');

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

  const { dispTex, normTex } = buildReliefMaps(rubbingImg, 1024, 410);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x151311);

  const width = canvasWrap.clientWidth || 800;
  const height = canvasWrap.clientHeight || 440;

  const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 60);
  camera.position.set(...CAMERA_PRESETS.front.pos);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  canvasWrap.append(renderer.domElement);

  // Constrained museum OrbitControls (prevents flipping behind/upside-down)
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.minDistance = 1.65;
  controls.maxDistance = 10.5;
  controls.minAzimuthAngle = -Math.PI * 0.42;
  controls.maxAzimuthAngle = Math.PI * 0.42;
  controls.minPolarAngle = Math.PI * 0.22;
  controls.maxPolarAngle = Math.PI * 0.72;
  controls.target.set(...CAMERA_PRESETS.front.target);
  controls.update();

  // RTI-style lighting rig
  const ambientLight = new THREE.AmbientLight(0xd9ccb8, 0.34);
  scene.add(ambientLight);

  const fillLight = new THREE.DirectionalLight(0x9fb2c9, 0.25);
  fillLight.position.set(-4, -2, 3);
  scene.add(fillLight);

  const rakingLight = new THREE.DirectionalLight(0xffe9c7, 2.35);
  rakingLight.position.set(4.5, 2.4, 2.8);
  scene.add(rakingLight);

  const slabW = 6.2;
  const slabH = 2.48;
  const slabD = 0.42;

  const slabGroup = new THREE.Group();
  scene.add(slabGroup);

  const sideMat = new THREE.MeshStandardMaterial({ color: 0x524b43, roughness: 0.94, metalness: 0.04 });
  const backing = new THREE.Mesh(new THREE.BoxGeometry(slabW, slabH, slabD), sideMat);
  backing.position.z = -slabD / 2;
  slabGroup.add(backing);

  const reliefGeo = new THREE.PlaneGeometry(slabW, slabH, 300, 120);
  const reliefMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    displacementMap: dispTex,
    displacementScale: 0.16,
    normalMap: normTex,
    normalScale: new THREE.Vector2(1.6, 1.6),
    roughness: 0.82,
    metalness: 0.06
  });
  const reliefMesh = new THREE.Mesh(reliefGeo, reliefMat);
  reliefMesh.position.z = 0.002;
  slabGroup.add(reliefMesh);

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(slabW + 0.5, 0.24, 1.15),
    new THREE.MeshStandardMaterial({ color: 0x24211e, roughness: 0.9, metalness: 0.05 })
  );
  plinth.position.set(0, -slabH / 2 - 0.12, -0.15);
  slabGroup.add(plinth);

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

  // 4 museum inspection modes: stone / clay / specular (RTI) / rubbing
  function setMaterialMode(mode) {
    if (mode === 'stone') {
      reliefMat.map = stoneTex;
      reliefMat.color.setHex(0xffffff);
      reliefMat.roughness = 0.82;
      reliefMat.metalness = 0.06;
      ambientLight.intensity = 0.36;
      rakingLight.intensity = 2.35;
    } else if (mode === 'clay') {
      reliefMat.map = null;
      reliefMat.color.setHex(0xd6cbb8);
      reliefMat.roughness = 0.74;
      reliefMat.metalness = 0.05;
      ambientLight.intensity = 0.28;
      rakingLight.intensity = 2.5;
    } else if (mode === 'rti') {
      // Specular Enhancement (RTI mode) — suppresses color noise, highlights micro-chisel marks
      reliefMat.map = null;
      reliefMat.color.setHex(0x8e867c);
      reliefMat.roughness = 0.28;
      reliefMat.metalness = 0.45;
      ambientLight.intensity = 0.14;
      rakingLight.intensity = 3.2;
    } else if (mode === 'rubbing') {
      reliefMat.map = rubbingTex;
      reliefMat.color.setHex(0xffffff);
      reliefMat.roughness = 0.9;
      reliefMat.metalness = 0.04;
      ambientLight.intensity = 0.42;
      rakingLight.intensity = 2.1;
    }
    reliefMat.needsUpdate = true;
    for (const btn of container.querySelectorAll('[data-3d-mat]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset['3dMat'] === mode));
    }
  }

  for (const btn of container.querySelectorAll('[data-3d-mat]')) {
    btn.addEventListener('click', () => setMaterialMode(btn.dataset['3dMat']));
  }

  // Interactive RTI Virtual Light Sphere
  let autoLight = true;
  let lightVec = { x: 0.65, y: 0.38 };

  function applyLightVec(nx, ny) {
    const r = Math.hypot(nx, ny);
    const cx = r > 0.96 ? (nx / r) * 0.96 : nx;
    const cy = r > 0.96 ? (ny / r) * 0.96 : ny;
    lightVec = { x: cx, y: cy };
    const cz = Math.sqrt(Math.max(0.06, 1 - cx * cx - cy * cy));
    rakingLight.position.set(cx * 7.5, cy * 5.5, cz * 4.5);
    if (lightDot) {
      lightDot.style.left = `${(cx * 0.5 + 0.5) * 100}%`;
      lightDot.style.top = `${(-cy * 0.5 + 0.5) * 100}%`;
    }
  }

  if (lightPad) {
    let draggingLight = false;
    const updateFromEvent = e => {
      const rect = lightPad.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      autoLight = false;
      applyLightVec(nx, ny);
    };
    lightPad.addEventListener('pointerdown', e => {
      e.stopPropagation();
      draggingLight = true;
      lightPad.setPointerCapture(e.pointerId);
      updateFromEvent(e);
    });
    lightPad.addEventListener('pointermove', e => {
      if (!draggingLight) return;
      e.stopPropagation();
      updateFromEvent(e);
    });
    lightPad.addEventListener('pointerup', () => { draggingLight = false; });
    lightPad.addEventListener('dblclick', e => {
      e.stopPropagation();
      autoLight = true;
    });
  }

  depthSlider?.addEventListener('input', () => {
    const factor = Number(depthSlider.value) / 100;
    reliefMat.displacementScale = 0.16 * factor;
    reliefMat.normalScale.set(1.6 * factor, 1.6 * factor);
  });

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

    if (autoLight) {
      applyLightVec(Math.sin(elapsed * 0.55) * 0.82, 0.36 + Math.cos(elapsed * 0.4) * 0.25);
    }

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

  if (statusEl) statusEl.textContent = '左键拖动旋转石刻 · 滚轮缩放 · 拖动右下角光球可自由控制 RTI 侧光方向（双击恢复自动巡游）';
  animate();
}
