const panel = document.querySelector('#aq-inscription');
const canvases = [...panel.querySelectorAll('canvas')];
const controls = panel.querySelector('.inscription-controls');
const images = panel.querySelector('.inscription-images');
const status = panel.querySelector('.inscription-status');
const strength = controls.querySelector('input');
const buttons = [...controls.querySelectorAll('button')];
const output = controls.querySelector('output');
let crops;
let pending;
let column = 0;

async function cropImage(src, [left, top, right, bottom]) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = Math.round((right - left) * image.naturalWidth);
  canvas.height = Math.round((bottom - top) * image.naturalHeight);
  const context = canvas.getContext('2d');
  context.drawImage(image, left * image.naturalWidth, top * image.naturalHeight,
    canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function enhanceRubbing(canvas) {
  const context = canvas.getContext('2d');
  const { width, height } = canvas;
  const image = context.getImageData(0, 0, width, height);
  const integral = new Float64Array((width + 1) * (height + 1));
  const stride = width + 1;
  const pixels = image.data;
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += pixels[(y * width + x) * 4];
      integral[(y + 1) * stride + x + 1] = row + integral[y * stride + x + 1];
    }
  }
  const amount = Number(strength.value) / 100;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - 5), right = Math.min(width, x + 6);
      const top = Math.max(0, y - 5), bottom = Math.min(height, y + 6);
      const average = (integral[bottom * stride + right] - integral[top * stride + right]
        - integral[bottom * stride + left] + integral[top * stride + left]) / ((right - left) * (bottom - top));
      const i = (y * width + x) * 4;
      const detail = pixels[i] - average;
      const change = Math.max(-46, Math.min(46, detail * 1.35));
      for (let channel = 0; channel < 3; channel++) pixels[i + channel] += amount * change;
    }
  }
  context.putImageData(image, 0, 0);
}

function draw() {
  if (!crops) return;
  for (const [index, target] of canvases.entries()) {
    const source = crops[index === 0 ? 0 : 1];
    target.width = source.width;
    target.height = source.height;
    const context = target.getContext('2d');
    context.drawImage(source, 0, 0);
    if (index === 2 && Number(strength.value)) enhanceRubbing(target);
    if (column) {
      const band = target.width / 6;
      const x = (6 - column) * band;
      context.fillStyle = '#160e0980';
      context.fillRect(0, 0, x, target.height);
      context.fillRect(x + band, 0, target.width, target.height);
      context.strokeStyle = '#ffdc87';
      context.lineWidth = Math.max(1, target.width / 95);
      context.strokeRect(x + .5, 1, band - 1, target.height - 2);
    }
  }
}

function update() {
  output.value = strength.value + '%';
  draw();
}

strength.addEventListener('input', update);
for (const button of buttons) button.addEventListener('click', () => {
  column = Number(button.dataset.column);
  for (const control of buttons) control.setAttribute('aria-pressed', String(control === button));
  status.textContent = column ? '定位到从右往左第 ' + column + ' 列的近似范围。' : '已显示铭文全幅。';
  draw();
});

panel.addEventListener('toggle', async () => {
  if (!panel.open || pending || crops) return;
  pending = true;
  controls.hidden = false;
  status.textContent = '正在准备铭文裁片…';
  try {
    crops = await Promise.all([
      cropImage('./media/aq.webp', [.039, .17, .168, .855]),
      cropImage('./media/aq-rubbing.webp', [.006, .12, .137, .883])
    ]);
    images.hidden = false;
    status.textContent = '已显示铭文全幅。';
    update();
  } catch {
    status.textContent = '影像加载失败。可阅读下方释文，或合上后重试。';
  } finally {
    pending = false;
  }
});
if (location.hash === '#aq-inscription') panel.open = true;
window.addEventListener('hashchange', () => {
  if (location.hash === '#aq-inscription') {
    panel.open = true;
    panel.scrollIntoView();
  }
});
