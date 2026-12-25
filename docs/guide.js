// Self-contained for the offline edition. Sources are catalog items or exhibit notes.
export function localReply(question, state, catalog) {
  const profile = { style: '通俗', bookmarks: [], visited: [], ...state?.profile };
  const session = { ...state?.session };
  const entries = catalog?.entries || [];
  const text = String(question || '').normalize('NFKC').trim();
  const prefix = text.match(/^关于\s*《(许阿瞿(?:画像石)?|鸿门宴)》\s*,?/);
  const q = text.slice(prefix?.[0].length || 0).replace(/[\s《》「」“”"'、,。!?]/g, '');
  const exhibit = prefix?.[1].replace('画像石', '');
  const last = exhibit && session.current_exhibit !== exhibit ? '' : session.catalogTopic;
  delete session.catalogTopic;
  const feast = /鸿门宴|项伯|项庄|项羽|刘邦|范增|樊哙/.test(q);
  const xu = /阿瞿|鸠车|百戏|童戏|跳丸|年甫/.test(q);
  if (feast !== xu) session.current_exhibit = feast ? '鸿门宴' : '许阿瞿';
  else if (exhibit) session.current_exhibit = exhibit;
  const lookup = term => entries.find(entry => entry.terms.includes(term));
  const notes = {
    lab: {label:'站内图像实验 · 亮度曲面', href:session.current_exhibit === '许阿瞿' ? '#aq-lab' : '#feast-lab'},
    methods: {label:'本站 · 数字展览制作方法', href:'#media-methods'},
    inscription: {label:'站内对读 · 铭文与处理方法', href:'#aq-inscription'}
  };
  function respond(answer, ids = [], topic) {
    if (topic) session.catalogTopic = topic;
    return {
      answer,
      sources: ids.map(id => catalog?.sources?.[id] || notes[id]).filter(Boolean),
      mode: 'catalog',
      state: { ...state, profile, session }
    };
  }
  const entryReply = (entry, topic) => entry ? respond(entry.answer, entry.sources, topic) : unknown();
  const unknown = () => respond('现有馆藏资料里没有找到答案。可以换个问法，或问“项伯在哪里？”“鸠车是什么？”');
  const comparison = /对比|比较|区别|异同|不同|差别|一样|相同|两件|两块|两幅|两把|两边|两处|分别/.test(q);
  const position = /在哪|哪里|哪儿|哪个|哪一|位置|怎么找|左边|右边/.test(q);

  // The exhibit name inserted by the website is context, not a search result.
  const banquet = feast || /宴席|宴会|剑舞|舞剑/.test(q);
  const acrobat = /百戏|飞剑|跳丸|杂技|抛剑/.test(q);
  const both = (banquet && (xu || acrobat)) || (exhibit === '鸿门宴' && acrobat) ||
    (exhibit === '许阿瞿' && banquet) || /两幅|两处|两块|两把|两边|两件|两张/.test(q);
  const otherSword = (last === '项庄' && acrobat) || (last === '百戏' && banquet);
  if ((/剑/.test(q) && both && (comparison || /和|与|跟|也|又/.test(q))) ||
      (otherSword && /剑|呢|不同|区别/.test(q))) {
    return respond('《鸿门宴》里，剑握在舞者手中。按一种释读，项庄借舞剑接近刘邦。《许阿瞿画像石》下层，剑和丸子飞到艺人头顶，这是杂技“飞剑跳丸”。',
      ['feast', 'history', 'xu'], '两把剑');
  }
  if (((acrobat || (/下层/.test(q) && (xu || exhibit === '许阿瞿'))) && /剑|表演什么|在做什么/.test(q)) ||
      (last === '两把剑' && /后者|百戏|杂技|第二/.test(q))) {
    return respond('看下层左边，艺人仰着头，上方有细长的剑和圆点。河南博物院的研究把这一幕读作“飞剑跳丸”，艺人在抛接两把剑和四颗丸子。', ['xu'], '百戏');
  }
  if (last === '两把剑' && /前者|项庄|第一|宴席/.test(q)) return entryReply(lookup('项庄'), '项庄');

  // Distinguish image measurements from physical measurements and lost text.
  const lettering = /铭文|题字|刻字|释文|缺字|残字|文字|笔画|□/.test(q);
  const aboutText = lettering || (!feast && ['铭文','年龄'].includes(last));
  const brightness = /亮度曲面|亮度图|三维亮度|灰度曲面|曲面高度|亮度分布/.test(q);
  if (/三维浮雕|三维模型|三角网格|虚拟侧光/.test(q) || (last === '浮雕' && !brightness && /深|高度|实测/.test(q))) {
    return respond('短片根据拓片的明暗和轮廓估算相对高度，做成三角网格，再用虚拟光照突出轮廓。原石的实际深度需要实测。', ['methods'], '浮雕');
  }
  if (brightness || /刻[痕线].{0,5}(?:深|高度)|越高越深/.test(q)
      || (last === '亮度曲面' && !lettering && /亮|暗|颜色|深|高|低|测量|起伏|美感/.test(q))) {
    return respond('亮度曲面上，位置越高、颜色越暖，表示照片里那一处越亮。增强前后用同一把亮度标尺，能看明暗变化，不能测量刻痕深浅。', ['lab'], '亮度曲面');
  }
  if ((aboutText && /增强|补|恢复|修复|复原|还原|磨损|漫漶|不清|缺字|空白|方框|□|处理|原石还是拓片|技术|算法|方法|步骤|CLAHE/i.test(q))
      || /补字|补全笔画|补出.{0,4}字/.test(q)) {
    if (/技术|方法|步骤|算法|怎么做|怎么处理|如何增强|怎么增强|CLAHE/i.test(q)) {
      return respond('铭文增强从原石特写开始。先做灰度化、双边滤波和光照校正，再用 CLAHE 拉开局部明暗，最后锐化刻线。只能突出照片里已有的笔画。', ['inscription'], '铭文');
    }
    return respond('铭文增强能让原石照片里已有的刻线更清楚，不能补回磨失的笔画。对照拓片时，释文里仍辨不清的字用“□”标出。', ['inscription','xu'], '铭文');
  }

  const child = /瞿|孩子|孩童|小朋友|小孩/.test(q) || exhibit === '许阿瞿';
  const pronoun = /^(那|这|他|她|它|画中|画里|是|用|什么|材质|材料|铜|木|几岁|多大|多少岁|年龄|在哪|为什么|怎么|从哪|读音|念|哪一|谁)/.test(q);
  const afterChild = !feast && ['许阿瞿','年龄','铭文'].includes(last) && pronoun;
  const age = /几岁|多少岁|年龄|五岁|年甫|去世时|离世时/.test(q) || (/多大/.test(q) && !/画像石|石头|尺寸|车|墓/.test(q));
  if ((child || afterChild || /年甫|去离世荣/.test(q)) && !feast) {
    if (age || (last === '年龄' && !/名字|题名|姓名|车|玩具|出土/.test(q) && /看出|哪里|哪儿|哪[一几]列|知道|证据|依据/.test(q))) {
      return respond('许阿瞿去世时只有五岁。看左侧铭文右起第二列，开头写着“年甫五岁，去离世荣”。“甫”是“才”的意思。', ['xu','inscription'], '年龄');
    }
    if (!lettering && /怎么读|怎么念|读什么|念什么|拼音|读音|字音|几声/.test(q) && lookup('瞿怎么读')) {
      return entryReply(lookup('瞿怎么读'), '许阿瞿');
    }
    if (/名字|题名|姓名|阿瞿|孩子|他/.test(q) && position && !/车|玩具|出土|藏|铭文/.test(q)) {
      return respond('在画面上层左侧找坐在榻上的孩子。他脸的右边刻着一列小字，从上往下读是“许阿瞿”。', ['xu'], '许阿瞿');
    }
  }
  if (age) return unknown();

  const cart = lookup('鸠车');
  const asksCart = /鸠车|小车|鸟形车|鸟玩具|牵.{0,6}车|拉.{0,6}车/.test(q);
  const material = /材质|材料|什么做|什么制|铜做|铜制|铜铸|是铜|木头|木制|木做/.test(q);
  const related = last === '鸠车' && !feast && !lettering && !/瞿|孩子|孩童/.test(q) && pronoun;
  if (cart && (asksCart || (related && (material || comparison || /关系|出土|实物|收藏|哪[里儿]/.test(q))))) {
    session.current_exhibit = '许阿瞿';
    if (comparison || /同一|关系|对照/.test(q) || (material && (!/铜鸠车/.test(q) || /画中|画里|石上|牵|拉/.test(q)))) {
      return respond('单凭石刻看不出材质。南阳宗康墓出土的铜鸠车可作同类实物对照。', cart.sources, '鸠车');
    }
    if (/铜鸠车|出土|实物|哪[家个]馆|收藏/.test(q)) return entryReply(cart, '鸠车');
    return respond('孩子牵的是鸠车，一种带轮子的鸟形玩具。看画面上层右侧。', ['xu'], '鸠车');
  }
  if (feast && xu && comparison && lookup('两件藏品')) return entryReply(lookup('两件藏品'));
  const guard = /项伯/.test(q) || (last === '项伯' && !xu && !/项羽|项庄|范增|樊哙/.test(q) && pronoun);
  if (guard && position && !/出土|埋|葬/.test(q)) {
    return respond('看舞剑者左侧，那个拱手、正要起身的人，按徐潮海、季伟的释读就是项伯。', ['feast'], '项伯');
  }
  if ((guard && /谁|保护|护着|舞剑|干什么|做什么|怎么|为什么|作用/.test(q)) || /谁.{0,5}护.{0,2}刘邦/.test(q)) {
    return respond('《史记》写道，项庄借舞剑接近刘邦，项伯也拔剑起舞，用身体护住刘邦。', ['history'], '项伯');
  }
  if (/项庄|舞剑的|谁.{0,4}舞剑/.test(q) && /哪|谁|位置/.test(q)) {
    return respond('看画面中央扬臂举剑的人。按徐潮海、季伟的释读，这位舞者是项庄。', ['feast'], '项庄');
  }

  // Do not treat a generic verb, number or name as evidence for a different question.
  const overview = /介绍|讲讲|说说|谁|什么是|是什么|怎么样|看点|故事|怎么回事/.test(q);
  const broadName = /^(许阿瞿画像石|许阿瞿|阿瞿|鸿门宴|项伯|项庄|项羽|博物馆|汉画馆|南阳汉画馆)$/;
  let hit, score = 0;
  for (const entry of entries) {
    for (const term of entry.terms) {
      if (!q.includes(term)) continue;
      if (/^(在哪里|几岁|多少岁|五岁|阿瞿年龄|年甫)$/.test(term)) continue;
      if (/^(怎么看|怎么读|从哪看|看点)$/.test(term) && !/展览|画像石|汉画|图|画面|拓片/.test(q)) continue;
      if (/^(出土|发现|再用|断代|什么年代|纪年|年份|多少字|下层|六行|六列)$/.test(term)
          && (feast || !(xu || child || lettering || afterChild || /画像石|墓志|^下层(?:刻|画|有|在演|是什么|$)/.test(q)))) continue;
      if (/^(136|170|1935)$/.test(term) && !q.includes(term + (term === '136' ? '字' : '年'))) continue;
      if (/^(汉画馆|南阳汉画馆|博物馆)$/.test(term) && /在哪|哪里|地点/.test(q)) continue;
      const generic = broadName.test(term) && q !== term;
      if (generic && !overview && !/位置|在做什么|在哪里|在哪儿|坐在哪|建馆|成立|创建/.test(q)) continue;
      if (generic && /地址|几点|门票|交通|电话|吃什么|身高|死因|怎么死|出生/.test(q)) continue;
      const rank = generic ? 1 : term.length;
      if (rank > score) {
        score = rank;
        hit = entry;
      }
    }
  }
  if (!hit) return unknown();
  const topic = ['项伯','项庄','许阿瞿','百戏','铭文','鸠车'].find(name => hit.terms.includes(name));
  return entryReply(hit, topic);
}

const runtimeUrl = 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.mjs';
let engine;
let guideCatalogPromise;

async function readGuideFile(name) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(new URL(name, import.meta.url), { cache:'no-cache', signal: controller.signal });
    if (!response.ok) throw new Error('Failed to load ' + name);
    return await response.text();
  } finally {
    clearTimeout(timer);
  }
}

async function loadEngine(catalog) {
  const [module, code] = await Promise.all([import(runtimeUrl), readGuideFile('museum_agent.py')]);
  const runtime = await module.loadPyodide();
  runtime.FS.writeFile('museum_agent.py', code);
  runtime.FS.writeFile('guide-data.json', JSON.stringify(catalog));
  runtime.runPython(`
import json
from museum_agent import respond

def website_reply(question, context):
    state = json.loads(context)
    profile, session = state.setdefault('profile', {}), state.setdefault('session', {})
    answer = respond(profile, session, question, use_model=False)
    return json.dumps({'answer': answer, 'state': state}, ensure_ascii=False)
`);
  return runtime.globals.get('website_reply');
}

export async function reply(question, state) {
  guideCatalogPromise ||= readGuideFile('guide-data.json').then(JSON.parse).catch(error => {
    guideCatalogPromise = undefined;
    throw error;
  });
  const catalog = await guideCatalogPromise;
  const text = question.normalize('NFKC').trim();
  // Site-only prompts about the interactive tools stay with the exhibit.
  if (/亮度曲面|三维曲面|图像增强|图像实验|像素|CLAHE|曝光|如何操作|观看短片|拉动滑块|两把剑|两幅画里的剑/.test(text) && !/规划|路线/.test(text)) {
    const local = localReply(question, state, catalog);
    if (local.sources.length) return local;
  }
  // Loading the optional Python runtime must not block later catalog questions.
  engine ||= loadEngine(catalog).catch(error => {
    engine = undefined;
    throw error;
  });
  let timeout, result;
  try {
    const run = await Promise.race([engine, new Promise((_, reject) => {
      timeout = setTimeout(() => reject(new Error('Guide runtime timeout')), 8000);
    })]);
    result = JSON.parse(run(question, JSON.stringify(state || {})));
  } catch {
    const exact=catalog.entries.find(v=>v.title.replace(/[。？！? ！]/g,'')===text.replace(/[。？！? ！]/g,''));
    if (exact) {
      return { answer:exact.answer, state:{...state,session:{...state?.session,catalog_id:exact.id,catalog_object:exact.objects[0]}},
        sources:exact.sources.map(id=>catalog.sources[id]), mode:'catalog' };
    }
    const fallback = localReply(question, state, catalog);
    if (fallback.sources.length || !/路线|规划|分钟|记忆|偏好|打卡/.test(text)) return fallback;
    return { ...fallback, state: state || {}, answer: '路线和记忆服务暂时无法使用，请稍后重试。仍可查询馆藏资料。' };
  } finally {
    clearTimeout(timeout);
  }
  return formatGuideReply(result);
}

export function formatGuideReply(result) {
  const links = new Map();
  const answer = result.answer.replace(/^(?:- (.+?)：|   (展品入口|图录入口)：)(https?:\/\/\S+)$/gm, (_, label, kind, href) => {
    const match = href.match(/^https:\/\/ai2922\.github\.io\/nanyang-han-art\/(#[\w-]+)$/);
    const target = match ? new URL('./index.html' + match[1], import.meta.url).href : href;
    const anchor = match?.[1];
    const fallback = ({ '#feast-story':'鸿门宴 · 原石', '#feast-detail':'鸿门宴 · 拓片', '#aq-story':'许阿瞿 · 原石', '#aq-inscription':'许阿瞿 · 铭文' })[anchor];
    links.set(target, {label:label || fallback || kind, href:target});
    return '';
  }).replace(/^【参考出处】$/gm, '').replace(/\n{2,}   /g,'\n   ').replace(/\n{3,}/g,'\n\n').trim();
  return { ...result, answer, sources:[...links.values()], mode:'catalog' };
}
