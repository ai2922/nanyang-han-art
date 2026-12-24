(() => {
  'use strict';
  const root = document.getElementById('aq-inscription');
  const pair = root?.querySelector(':scope > .inscription-pair');
  if (!pair) return;
  const sources = [...pair.querySelectorAll('a img')];
  if (sources.length !== 2) return;

  // Hand-located regions in the 172 × 600 stone photo, checked against the rubbing.
  // The printed transcript has different line breaks and is never used as an image.
  const readings = [
    { key: 'year', text: '建宁', column: '右起第一列', rect: [139,78,24,45],
      note: '建宁是汉灵帝的年号。建宁三年是公元 170 年。' },
    { key: 'age', text: '年甫五岁', column: '右起第二列', rect: [115,37,25,86],
      note: '“甫”意为“才”。许阿瞿离世时才五岁。' },
    { key: 'parting', text: '去离世荣', column: '右起第二列', rect: [116,123,26,88],
      note: '紧接“年甫五岁”，家人用这四个字悼念离世的孩子。' }
  ];

  const panel = document.createElement('section');
  panel.className = 'insight';
  panel.setAttribute('aria-labelledby', 'insight-title');
  panel.innerHTML = `
    <div class="insight-head">
      <h4 id="insight-title">对读铭文</h4>
      <div class="insight-keys" role="group" aria-label="选取铭文局部">
        ${readings.map(r => `<button type="button" aria-pressed="false" aria-controls="insight-focus">${r.text}</button>`).join('')}
      </div>
      <button class="insight-close" type="button" hidden>收起局部</button>
    </div>
    <div class="insight-body">
      <div id="insight-focus" hidden>
        <div class="insight-note" aria-live="polite" aria-atomic="true">
          <span></span><strong></strong><p></p>
        </div>
        <div class="insight-detail">
          <figure><figcaption>原照局部</figcaption><canvas role="img"></canvas></figure>
          <div class="insight-reading"><span>释文</span><div></div></div>
          <figure><figcaption>增强局部</figcaption><canvas role="img"></canvas></figure>
        </div>
        <details class="insight-data">
          <summary>框内明暗对比</summary>
          <p class="insight-stat"></p>
          <p>数值越大，明暗差异越明显。石纹和噪点也会影响结果，辨字仍须核对拓片与释文。</p>
        </details>
      </div>
    </div>`;
  pair.before(panel);
  panel.querySelector('.insight-body').prepend(pair);
  const focus = panel.querySelector('#insight-focus');
  const close = panel.querySelector('.insight-close');
  const keys = [...panel.querySelectorAll('.insight-keys button')];
  const lenses = [...panel.querySelectorAll('.insight-detail canvas')];
  const note = panel.querySelector('.insight-note');
  const data = panel.querySelector('.insight-data');
  const result = data.querySelector('.insight-stat');
  const frames = sources.map(img => {
    const mark = document.createElement('span');
    mark.className = 'insight-mark';
    mark.hidden = true;
    mark.setAttribute('aria-hidden', 'true');
    img.after(mark);
    return mark;
  });
  let current = null;

  // Population standard deviation of grayscale samples in the unscaled crop.
  function deviation(canvas) {
    const pixels = canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
    let sum = 0, squares = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const v = Math.round(.299*pixels[i] + .587*pixels[i+1] + .114*pixels[i+2]);
      sum += v;
      squares += v*v;
    }
    const n = pixels.length / 4;
    return Math.sqrt(Math.max(0, squares/n - (sum/n)**2)).toFixed(1);
  }

  function draw() {
    if (!current || !sources.every(img => img.complete)) return;
    if (sources.some(img => img.naturalWidth !== 172 || img.naturalHeight !== 600)) {
      reset();
      panel.querySelector('.insight-head').hidden = true;
      return;
    }
    const [x,y,w,h] = current.rect;
    lenses.forEach((canvas,i) => {
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(sources[i],x,y,w,h,0,0,w,h);
    });
    try {
      const [before,after] = lenses.map(deviation);
      result.innerHTML = `<span>灰度标准差（${w} × ${h} 像素）</span><span>原照 ${before}　增强 ${after}</span>`;
    } catch {
      // file:// viewing can display a local image but disallow reading its pixels.
      result.textContent = '浏览器限制了图像取样，暂时无法计算。';
    }
  }

  function reset() {
    current = null;
    panel.classList.remove('is-reading');
    focus.hidden = close.hidden = true;
    data.open = false;
    keys.forEach(key => key.setAttribute('aria-pressed','false'));
    frames.forEach(mark => { mark.hidden = true; });
  }

  function show(reading) {
    current = reading;
    const [x,y,w,h] = reading.rect;
    panel.classList.add('is-reading');
    panel.style.setProperty('--insight-lines', reading.text.length);
    panel.style.setProperty('--insight-ratio', w/h);
    keys.forEach((key,i) => key.setAttribute('aria-pressed',String(reading === readings[i])));
    frames.forEach(mark => {
      Object.assign(mark.style,{ left: x/172*100+'%', top: y/600*100+'%',
        width: w/172*100+'%', height: h/600*100+'%' });
      mark.hidden = false;
    });
    focus.hidden = close.hidden = false;
    note.querySelector('span').textContent = reading.column;
    note.querySelector('strong').textContent = reading.text;
    note.querySelector('p').textContent = reading.note;
    panel.querySelector('.insight-reading div').replaceChildren(...[...reading.text].map(c => {
      const glyph = document.createElement('span');
      glyph.textContent = c;
      return glyph;
    }));
    result.textContent = '正在读取图像…';
    lenses.forEach((canvas,i) => {
      canvas.setAttribute('aria-label',reading.text + (i ? '增强图局部' : '原石照片局部'));
      canvas.width = w;
      canvas.height = h;
      sources[i].loading = 'eager';
    });
    draw();
  }

  function dismiss() {
    const restore = keys[readings.indexOf(current)];
    reset();
    restore?.focus({preventScroll:true});
  }
  sources.forEach(img => {
    img.addEventListener('load',draw);
    img.addEventListener('error',draw);
  });
  keys.forEach((key,i) => key.addEventListener('click',() => {
    if (readings[i] === current) dismiss();
    else show(readings[i]);
  }));
  close.addEventListener('click',dismiss);
  panel.addEventListener('keydown',e => {
    if (e.key === 'Escape' && current) { e.stopPropagation(); dismiss(); }
  });
  window.addEventListener('read-inscription',e => {
    const reading = readings.find(r => r.key === e.detail);
    if (!reading) return;
    root.open = true;
    show(reading);
    requestAnimationFrame(() => {
      panel.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    });
  });
})();
