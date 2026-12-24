// A probe only reads the two source images and the grids used by renderLab.
// All marks are HTML overlays. The enlarged views have separate backing stores.
const bound = (x, max) => Math.max(0, Math.min(max, x));
const pct = n => (n * 100) + '%';

function el(tag, cls, text) {
  const node = document.createElement(tag);
  node.className = cls;
  if (tag === 'button') node.type = 'button';
  if (text) node.textContent = text;
  return node;
}

export function setupProbe(lab, columns, rows) {
  const pair = lab.querySelector('.lab-surface-pair');
  const source = pair.querySelector('.lab-original');
  const enhanced = pair.querySelector('.lab-enhanced');
  const width = enhanced.width, height = enhanced.height;
  const feast = lab.id === 'feast-lab';
  // Coordinates refer to the displayed crop, not the whole photograph.
  const preset = feast ? [.51, .09] : [.837, .31];
  const detail = feast ? '剑锋' : '鸠车';
  const home = [Math.floor(preset[0] * columns), Math.floor(preset[1] * rows)];
  let [col, row] = home;
  let grids, visible = true;
  const zoom = 3;
  const cropW = width / zoom, cropH = Math.min(height, cropW / 3.2);
  let left, top;
  const bar = el('div', 'probe-tools');
  const tip = el('span', 'probe-tip', '点击照片或曲面，方向键微调');
  tip.id = lab.id + '-probe-tip';
  const reset = el('button', 'probe-reset', '定位' + detail);
  const toggle = el('button', 'probe-toggle', '隐藏标记');
  const status = el('span', 'probe-status');
  status.setAttribute('role', 'status');
  bar.append(el('strong', 'probe-title', '同点对照'), tip, reset, toggle, status);
  pair.before(bar);
  pair.classList.add('probe-pair');
  const info = el('div', 'probe-info');
  const coords = el('span', 'probe-coords');
  info.append(coords, el('span', '', '本格平均亮度（0–255）不代表刻痕深度。'));
  pair.after(info);

  // Keep in sync with the 360 × 246 projection in drawLuminanceSurface.
  function project(i, light) {
    const x = (i % columns) / (columns - 1);
    const y = Math.floor(i / columns) / (rows - 1);
    return [106 + 222*x - 78*y, 209 + 15*x - 67*y - light*114/255];
  }

  function select(x, y) {
    col = bound(x, columns - 1);
    row = bound(y, rows - 1);
    if (!visible) show(true);
    else paint();
    status.textContent = coords.textContent + '，原照 ' + views[0].value.textContent +
      '，增强后 ' + views[1].value.textContent;
  }

  // sampleLuminance uses floor(k*size/count) for both boundaries of each cell.
  function cell(pos, size, count) {
    return Math.ceil((Math.floor(pos) + 1) * count / size) - 1;
  }
  function center(k, size, count) {
    return (Math.floor(k*size/count) + Math.floor((k+1)*size/count)) / 2;
  }
  function hit(u, v, type, side) {
    if (type === 'surface') {
      // Resolve the closest plotted sample in screen space. A ridge may
      // obscure other rows, so picking a photo is always unambiguous.
      const values = grids[side];
      let best = Infinity, found = 0;
      for (let i = 0; i < values.length; i++) {
        const [x, y] = project(i, values[i]);
        const d = (x - u*360)**2 + (y - v*246)**2;
        if (d < best) { best = d; found = i; }
      }
      select(found % columns, Math.floor(found / columns));
    } else {
      const x = type === 'zoom' ? left + u*cropW : u*width;
      const y = type === 'zoom' ? top + v*cropH : v*height;
      select(cell(x, width, columns), cell(y, height, rows));
    }
  }

  function wrap(media, kind, side, label) {
    const box = el('div', 'probe-view probe-' + kind);
    const button = el('button', 'probe-pick');
    button.setAttribute('aria-label', label + '，点选网格');
    button.setAttribute('aria-describedby', tip.id);
    const mark = el('span', 'probe-mark');
    mark.setAttribute('aria-hidden', 'true');
    button.append(mark);
    media.replaceWith(box);
    box.append(media, button);
    button.addEventListener('click', event => {
      if (!grids) return;
      if (!event.detail && !event.clientX && !event.clientY) return select(col, row);
      const rect = button.getBoundingClientRect();
      hit((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height, kind, side);
    });
    button.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || !grids) return;
      const delta = {ArrowLeft:[-1,0], ArrowRight:[1,0], ArrowUp:[0,-1], ArrowDown:[0,1]}[event.key];
      if (!delta && event.key !== 'Home') return;
      event.preventDefault();
      if (delta) select(col+delta[0], row+delta[1]);
      else select(...home);
    });
    return mark;
  }

  const views = [source, enhanced].map((photo, side) => {
    const name = side ? '增强图' : '原照';
    const plot = photo.closest('figure').querySelector('.lab-plot');
    const strip = el('div', 'probe-detail');
    const legend = el('div', 'probe-legend');
    const value = el('b', 'probe-value');
    legend.append(el('span', '', '局部 ×' + zoom), el('span', '', '亮度 '), value);
    const crop = el('canvas', 'probe-crop');
    crop.width = Math.round(cropW);
    crop.height = Math.round(cropH);
    crop.setAttribute('aria-hidden', 'true');
    strip.append(legend, crop);
    photo.after(strip);
    const pictureMark = wrap(photo, 'photo', side, name);
    const zoomMark = wrap(crop, 'zoom', side, name + '放大局部');
    const plotMark = wrap(plot, 'surface', side, name + '亮度曲面');
    return {photo, pictureMark, zoomMark, plotMark, crop, value, ctx:crop.getContext('2d')};
  });

  function at(mark, u, v) {
    mark.style.left = pct(u);
    mark.style.top = pct(v);
  }
  function paint() {
    if (!grids) return;
    const i = row * columns + col;
    const x = center(col, width, columns), y = center(row, height, rows);
    left = bound(x - cropW/2, width - cropW);
    top = bound(y - cropH/2, height - cropH);
    coords.textContent = '第 ' + (col+1) + ' 列 · 第 ' + (row+1) + ' 行';
    views.forEach(({photo, pictureMark, zoomMark, plotMark, crop, value, ctx}, side) => {
      const light = grids[side][i];
      value.textContent = light.toFixed(1);
      at(pictureMark, x/width, y/height);
      ctx.drawImage(photo, left, top, cropW, cropH, 0, 0, crop.width, crop.height);
      at(zoomMark, (x-left)/cropW, (y-top)/cropH);
      const [px, py] = project(i, light);
      at(plotMark, px/360, py/246);
      plotMark.parentNode.style.setProperty('--probe-x', pct(px/360));
      plotMark.parentNode.style.setProperty('--probe-y', pct(py/246));
      plotMark.parentNode.style.setProperty('--probe-height', pct(light*114/255/246));
    });
  }
  function show(on) {
    visible = on;
    pair.classList.toggle('probe-off', !on);
    toggle.textContent = on ? '隐藏标记' : '显示标记';
    paint();
  }
  toggle.onclick = () => show(!visible);
  reset.onclick = () => select(...home);
  show(true);
  return (beforeGrid, nowGrid) => {
    grids = [beforeGrid, nowGrid];
    paint();
  };
}
