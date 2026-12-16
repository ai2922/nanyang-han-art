import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/controls/OrbitControls.js';

const CAMERA_PRESETS = {
  front:   { pos: [0, 2.6, 8.2],    target: [0, 1.15, 0] },
  sword:   { pos: [0.3, 2.0, 3.6],  target: [0.15, 1.35, 0.2] },
  xiangyu: { pos: [4.2, 2.0, 2.2],  target: [0.4, 1.15, 0.1] },
  liubang: { pos: [1.5, 1.85, 2.8], target: [2.8, 1.15, 0] },
  top:     { pos: [0, 8.8, 2.4],    target: [0, 0.6, 0] }
};

function makeMat(color, roughness = 0.78, metalness = 0.08) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function createFigure(config) {
  const {
    name,
    role,
    robeColor,
    trimColor = 0xb58d58,
    skinColor = 0xd8b48e,
    pose = 'stand', // 'stand' | 'kneel-stand' | 'kneel-rise' | 'sword' | 'kneel-bow' | 'kneel-sword'
    crown = 'cap'   // 'none' | 'cap' | 'tall' | 'warrior'
  } = config;

  const group = new THREE.Group();
  const robeMat = makeMat(robeColor, 0.82, 0.05);
  const trimMat = makeMat(trimColor, 0.55, 0.22);
  const skinMat = makeMat(skinColor, 0.75, 0.02);
  const hairMat = makeMat(0x231d19, 0.85, 0.05);
  const bronzeMat = makeMat(0x7c6f52, 0.35, 0.72);
  const bladeMat = makeMat(0xcfd5dc, 0.22, 0.85);

  const isKneeling = pose.startsWith('kneel-') && pose !== 'kneel-stand';
  const bodyY = isKneeling ? 0.55 : 0.92;

  // Lower body / robe skirt
  if (isKneeling) {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 0.56, 14), robeMat);
    skirt.position.y = 0.28;
    skirt.scale.set(1.0, 1.0, 1.18);
    skirt.castShadow = true;
    skirt.receiveShadow = true;
    group.add(skirt);

    // Mat under kneeling figure
    const mat = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 0.95), makeMat(0x8a6d4b, 0.9, 0.0));
    mat.position.y = 0.025;
    mat.receiveShadow = true;
    group.add(mat);
  } else {
    const legH = pose === 'kneel-stand' ? 0.72 : 0.88;
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, legH, 14), robeMat);
    skirt.position.y = legH / 2;
    if (pose === 'sword') {
      skirt.scale.set(1.25, 1.0, 0.9);
    }
    skirt.castShadow = true;
    skirt.receiveShadow = true;
    group.add(skirt);
  }

  // Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.26, 0.62, 14), robeMat);
  torso.position.y = bodyY + 0.24;
  torso.castShadow = true;
  group.add(torso);

  // Collar / sash trim
  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.032, 8, 18), trimMat);
  sash.rotation.x = Math.PI / 2;
  sash.position.y = bodyY - 0.02;
  group.add(sash);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 14), skinMat);
  head.position.y = bodyY + 0.72;
  head.castShadow = true;
  group.add(head);

  // Topknot / hair
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
  hair.position.y = bodyY + 0.73;
  group.add(hair);

  // Crown / headgear
  if (crown === 'tall') {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 0.24, 10), hairMat);
    cap.position.y = bodyY + 0.93;
    group.add(cap);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.04, 12), trimMat);
    band.position.y = bodyY + 0.83;
    group.add(band);
  } else if (crown === 'warrior') {
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.18, 10), trimMat);
    helm.position.y = bodyY + 0.9;
    group.add(helm);
  } else if (crown === 'cap') {
    const bun = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.12, 10), hairMat);
    bun.position.y = bodyY + 0.89;
    group.add(bun);
  }

  // Arms & pose-specific props
  const armGeo = new THREE.CylinderGeometry(0.065, 0.09, 0.5, 10);
  const leftArm = new THREE.Mesh(armGeo, robeMat);
  const rightArm = new THREE.Mesh(armGeo, robeMat);
  leftArm.castShadow = true;
  rightArm.castShadow = true;

  let swordPivot = null;

  if (pose === 'sword') {
    // Xiang Zhuang: dynamic raised sword arm + sweeping sleeve
    rightArm.position.set(0.28, bodyY + 0.56, 0.06);
    rightArm.rotation.z = -2.25;
    rightArm.rotation.x = 0.25;

    leftArm.position.set(-0.32, bodyY + 0.34, 0.12);
    leftArm.rotation.z = 1.15;
    leftArm.rotation.x = -0.35;

    // Long Han bronze/iron sword
    swordPivot = new THREE.Group();
    swordPivot.position.set(0.42, bodyY + 0.72, 0.12);
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.22, 8), bronzeMat);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.04), bronzeMat);
    guard.position.y = 0.11;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.92, 0.012), bladeMat);
    blade.position.y = 0.58;
    blade.castShadow = true;
    swordPivot.add(hilt, guard, blade);
    swordPivot.rotation.z = -0.58;
    swordPivot.rotation.x = 0.18;
    group.add(swordPivot);
  } else if (pose === 'kneel-sword') {
    // Xiang Yu: broad shoulders, right hand pressing on sword hilt
    torso.scale.set(1.16, 1.05, 1.1);
    rightArm.position.set(0.26, bodyY + 0.18, 0.16);
    rightArm.rotation.z = -0.35;
    rightArm.rotation.x = -0.45;

    leftArm.position.set(-0.26, bodyY + 0.22, 0.14);
    leftArm.rotation.z = 0.45;
    leftArm.rotation.x = -0.5;

    const sword = new THREE.Group();
    const sheath = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.022, 0.82, 8), bronzeMat);
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.18, 8), trimMat);
    hilt.position.y = 0.48;
    sword.add(sheath, hilt);
    sword.position.set(0.18, 0.44, 0.34);
    sword.rotation.z = 0.22;
    sword.rotation.x = -0.15;
    group.add(sword);
  } else if (pose === 'kneel-bow' || pose === 'kneel-rise') {
    // Liu Bang / Xiang Bo: hands clasped forward in salute / rising
    const lift = pose === 'kneel-rise' ? 0.12 : 0;
    torso.position.y += lift;
    head.position.y += lift;
    hair.position.y += lift;
    leftArm.position.set(-0.18, bodyY + 0.28 + lift, 0.24);
    leftArm.rotation.x = -1.1;
    leftArm.rotation.z = 0.42;
    rightArm.position.set(0.18, bodyY + 0.28 + lift, 0.24);
    rightArm.rotation.x = -1.1;
    rightArm.rotation.z = -0.42;
  } else if (pose === 'kneel-stand') {
    // Slightly crouched attendant
    torso.rotation.x = 0.14;
    leftArm.position.set(-0.22, bodyY + 0.16, 0.14);
    leftArm.rotation.x = -0.5;
    rightArm.position.set(0.22, bodyY + 0.16, 0.14);
    rightArm.rotation.x = -0.5;
  } else {
    // Standing attendant
    leftArm.position.set(-0.25, bodyY + 0.14, 0.04);
    leftArm.rotation.z = 0.12;
    rightArm.position.set(0.25, bodyY + 0.14, 0.04);
    rightArm.rotation.z = -0.12;
  }

  group.add(leftArm, rightArm);

  return { group, swordPivot, name, role, labelHeight: isKneeling ? 1.65 : 2.15 };
}

function createBanquetTable(x, z) {
  const g = new THREE.Group();
  const wood = makeMat(0x523422, 0.72, 0.06);
  const lacquer = makeMat(0x7c261c, 0.4, 0.12);
  const bronze = makeMat(0x8a7954, 0.38, 0.68);

  const top = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.56), lacquer);
  top.position.y = 0.34;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  for (const lx of [-0.38, 0.38]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.46), wood);
    leg.position.set(lx, 0.16, 0);
    leg.castShadow = true;
    g.add(leg);
  }

  // Wine vessel (zun) & ear cup (erbei)
  const vessel = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.18, 12), bronze);
  vessel.position.set(-0.18, 0.46, -0.05);
  vessel.castShadow = true;
  g.add(vessel);

  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.05, 10), lacquer);
  cup.position.set(0.16, 0.395, 0.06);
  g.add(cup);

  g.position.set(x, 0, z);
  return g;
}

export function initHongmen3D(container) {
  const canvasWrap = container.querySelector('.scene3d-stage');
  const labelsLayer = container.querySelector('.scene3d-labels');
  const statusEl = container.querySelector('.scene3d-status');

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1b1916);
  scene.fog = new THREE.FogExp2(0x1b1916, 0.045);

  const width = canvasWrap.clientWidth || 800;
  const height = canvasWrap.clientHeight || 440;

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
  camera.position.set(...CAMERA_PRESETS.front.pos);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  canvasWrap.append(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.minDistance = 2.6;
  controls.maxDistance = 15;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.target.set(...CAMERA_PRESETS.front.target);
  controls.update();

  // Lighting: warm Han banquet atmosphere
  scene.add(new THREE.AmbientLight(0xd9c6a8, 0.55));
  const keyLight = new THREE.DirectionalLight(0xffe6c2, 1.45);
  keyLight.position.set(4.5, 8.5, 6.0);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -6.5;
  keyLight.shadow.camera.right = 6.5;
  keyLight.shadow.camera.top = 5;
  keyLight.shadow.camera.bottom = -5;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x88a8c8, 0.45);
  rimLight.position.set(-6, 4, -5);
  scene.add(rimLight);

  // Flickering bronze lamps
  const lampLights = [];
  for (const lx of [-2.4, 2.4]) {
    const lamp = new THREE.Group();
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.12, 0.85, 10), makeMat(0x7c6f52, 0.4, 0.7));
    stand.position.y = 0.425;
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.08, 0.07, 12), makeMat(0x7c6f52, 0.4, 0.7));
    dish.position.y = 0.88;
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 8), new THREE.MeshBasicMaterial({ color: 0xffb85c }));
    flame.position.y = 0.96;
    lamp.add(stand, dish, flame);
    lamp.position.set(lx, 0, -1.35);
    scene.add(lamp);

    const pt = new THREE.PointLight(0xff9b42, 2.2, 7.5, 1.6);
    pt.position.set(lx, 1.15, -1.35);
    scene.add(pt);
    lampLights.push(pt);
  }

  // Banquet hall floor & stone plinth
  const floor = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.24, 5.4), makeMat(0x3a3229, 0.88, 0.04));
  floor.position.y = -0.12;
  floor.receiveShadow = true;
  scene.add(floor);

  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 3.8), makeMat(0x4a3b2e, 0.95, 0));
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.y = 0.005;
  carpet.receiveShadow = true;
  scene.add(carpet);

  // Han wooden pillars & rear backdrop screen with the actual stone relief texture
  const pillarMat = makeMat(0x61261c, 0.65, 0.08);
  for (const px of [-4.9, 4.9]) {
    for (const pz of [-2.1, 2.1]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 4.2, 12), pillarMat);
      pillar.position.set(px, 2.1, pz);
      pillar.castShadow = true;
      scene.add(pillar);
    }
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.24, 0.28), pillarMat);
  beam.position.set(0, 4.15, -2.1);
  scene.add(beam);

  // Rear stone relief screen (using feast-rubbing.webp for authentic Han context)
  const texLoader = new THREE.TextureLoader();
  const screenMat = makeMat(0x2d2721, 0.9, 0.05);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(9.2, 3.2, 0.14), screenMat);
  screen.position.set(0, 1.85, -2.22);
  screen.receiveShadow = true;
  scene.add(screen);
  texLoader.load('./media/feast-rubbing.webp', tex => {
    tex.colorSpace = THREE.SRGBColorSpace;
    screenMat.map = tex;
    screenMat.color.setHex(0xb8a995);
    screenMat.needsUpdate = true;
  });

  // Banquet tables in front of Xiang Yu & Liu Bang
  scene.add(createBanquetTable(3.15, 0.85));
  scene.add(createBanquetTable(1.65, 0.85));

  // Six figures positioned left-to-right matching the Han stone relief
  const figureSpecs = [
    { name: '仆从', role: '垂手侍立', x: -3.65, z: -0.25, rotY: 0.35,  pose: 'stand',       robeColor: 0x4b463d, crown: 'none' },
    { name: '仆从', role: '屈膝侍立', x: -2.65, z: -0.1,  rotY: 0.45,  pose: 'kneel-stand', robeColor: 0x564d41, crown: 'cap' },
    { name: '项伯', role: '拱手欲起', x: -1.45, z: 0.15,  rotY: 0.55,  pose: 'kneel-rise',  robeColor: 0x3b4d54, crown: 'cap' },
    { name: '项庄', role: '扬臂舞剑', x: 0.15,  z: 0.2,   rotY: 0.3,   pose: 'sword',       robeColor: 0x7e2f24, crown: 'warrior' },
    { name: '刘邦', role: '戴冠拱手', x: 1.75,  z: 0.05,  rotY: 1.15,  pose: 'kneel-bow',   robeColor: 0x6b4c30, crown: 'tall' },
    { name: '项羽', role: '按剑跪坐', x: 3.35,  z: 0.05,  rotY: -1.15, pose: 'kneel-sword', robeColor: 0x262426, crown: 'warrior' }
  ];

  const figures = figureSpecs.map(spec => {
    const fig = createFigure(spec);
    fig.group.position.set(spec.x, 0, spec.z);
    fig.group.rotation.y = spec.rotY;
    scene.add(fig.group);

    const tag = document.createElement('div');
    tag.className = 'scene3d-tag';
    tag.innerHTML = `<strong>${spec.name}</strong><span>${spec.role}</span>`;
    labelsLayer.append(tag);
    return { ...fig, tag, worldPos: new THREE.Vector3(spec.x, fig.labelHeight, spec.z) };
  });

  // Smooth camera transition state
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

    // Subtle sword dance & lamp flicker
    const xiangZhuang = figures[3];
    if (xiangZhuang?.swordPivot) {
      xiangZhuang.swordPivot.rotation.z = -0.58 + Math.sin(elapsed * 2.1) * 0.14;
      xiangZhuang.swordPivot.rotation.x = 0.18 + Math.cos(elapsed * 1.6) * 0.08;
    }
    lampLights.forEach((pt, idx) => {
      pt.intensity = 2.1 + Math.sin(elapsed * 6.5 + idx * 2.1) * 0.18;
    });

    if (camAnim) {
      camAnim.t = Math.min(1, camAnim.t + dt * 2.2);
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

  if (statusEl) statusEl.textContent = '左键拖动 360° 环视 · 滚轮缩放 · 右键平移';
  animate();
}
