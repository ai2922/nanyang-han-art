// Keep this function self-contained so a local exhibition can embed the same catalog.
export function localReply(question, state, catalog) {
  const profile = { style: '通俗', bookmarks: [], visited: [], ...state?.profile };
  const session = { ...state?.session };
  const entries = catalog?.entries || [];
  const text = String(question || '').normalize('NFKC').trim();
  const prefix = text.match(/^关于\s*《(许阿瞿画像石|鸿门宴)》\s*[,，]?/);
  const query = text.slice(prefix?.[0].length || 0).replace(/[\s《》「」“”"'、,。!?]/g, '');
  const lookup = term => entries.find(entry => entry.terms.includes(term));
  const respond = (answer, ids = []) => ({
    answer,
    sources: ids.map(id => catalog?.sources?.[id]).filter(Boolean),
    mode: 'catalog',
    state: { ...state, profile, session }
  });

  // Keep the referent only for the next related question, never across exhibits.
  const previous = session.catalogTopic;
  delete session.catalogTopic;
  const feast = /鸿门宴|项伯|项庄|项羽|刘邦|范增|樊哙/.test(query);
  const xu = /许阿瞿|阿瞿|鸠车|百戏|童戏/.test(query);
  if (feast !== xu) session.current_exhibit = feast ? '鸿门宴' : '许阿瞿';
  else if (prefix) session.current_exhibit = prefix[1].replace('画像石', '');
  const cart = lookup('鸠车');
  const related = previous === '鸠车' && !feast && prefix?.[1] !== '鸿门宴';
  const material = /材质|材料|什么做|什么制|铜做|铜制|铜铸|是铜|木头|木制|木做/.test(query);
  const compare = /同一|关系|一样|对照|区别|相同/.test(query);
  const asksCart = /鸠车|小车|鸟形车|鸟玩具|牵.{0,6}车|拉.{0,6}车/.test(query);
  const followUp = related && /^(那|它|这|画中|画里|是|用|什么|材质|材料|铜|木)/.test(query);
  if (cart && (asksCart || (followUp && (material || compare)))) {
    session.catalogTopic = '鸠车';
    session.current_exhibit = '许阿瞿';
    if (compare || (material && (!/铜鸠车/.test(query) || /画中|画里|石上|牵|拉/.test(query)))) {
      return respond('单凭石刻看不出材质。南阳宗康墓出土的铜鸠车可作同类实物对照。', cart.sources);
    }
    if (/铜鸠车|出土|实物|哪[里儿]|哪[家个]馆/.test(query)) return respond(cart.answer, cart.sources);
    return respond('孩子牵的是鸠车，一种带轮子的鸟形玩具。看画面上层右侧。', ['xu']);
  }

  // Prefer a specific question over the name automatically added by the exhibit link.
  let hit;
  if (/瞿/.test(query + (prefix?.[1] || '')) && !/铭文|全文/.test(query) && /怎么读|怎么念|读什么|念什么|拼音|读音|字音|几声/.test(query)) {
    hit = lookup('瞿怎么读');
  } else if (feast && xu && /对比|比较|区别|异同|不同|两件/.test(query)) {
    hit = lookup('两件藏品');
  } else if (/项伯/.test(query)) {
    hit = lookup('项伯');
  }
  if (!hit) {
    let best = 0;
    for (const entry of entries) {
      for (const term of entry.terms) {
        if (!query.includes(term)) continue;
        if (term === '在哪里' && !/汉画馆|博物馆/.test(query)) continue;
        const score = /^(许阿瞿画像石|许阿瞿|阿瞿|鸿门宴)$/.test(term) && query !== term ? 1 : term.length;
        if (score > best) {
          best = score;
          hit = entry;
        }
      }
    }
  }
  if (hit) {
    if (hit === cart) session.catalogTopic = '鸠车';
    if (hit.terms.includes('项伯') && /哪|位置|左|右/.test(query)) {
      return respond('看舞剑者左侧，那个拱手、正要起身的人，按徐潮海、季伟的释读就是项伯。', ['feast']);
    }
    return respond(hit.answer, hit.sources);
  }
  return respond('馆藏资料里暂时没有找到答案。可以问“项伯在哪儿？”或“许阿瞿怎么读？”');
}

const runtimeUrl = 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.mjs';
let engine;
let guideCatalogPromise;

async function readGuideFile(name) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(new URL(name, import.meta.url), { signal: controller.signal });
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
  const needsAgent = /路线|规划|导览|怎么逛|参观|重排|改成|调整|打卡|看完这一站|进度|\d+\s*分/.test(text)
    || /收藏|记忆|偏好|约定|习惯|忘掉|忘记|重置|新对话|还记得|需要沿用/.test(text)
    || /开门|穿什么|几点开放|回到刚才|接着往下|现在做到哪|先问问我|先别急着改|完整版/.test(text)
    || /哪部分|改哪里|哪一处|哪一段/.test(text)
    || (state?.session?.pending && /^\d+$/.test(text));
  const style = text.match(/学术|通俗|亲子/)?.[0];
  if (!needsAgent && style && /用|风格|模式|切换/.test(text)) {
    const result = localReply(question, state, catalog);
    result.state.profile.style = style;
    const confirmation = '已记住「' + style + '」讲解偏好。';
    result.answer = result.sources.length ? confirmation + '\n' + result.answer : confirmation;
    return result;
  }
  if (!needsAgent) return localReply(question, state, catalog);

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
    const fallback = localReply(question, state, catalog);
    if (fallback.sources.length) return fallback;
    return { ...fallback, state: state || {}, answer: '路线和记忆服务暂时无法使用，请稍后重试。仍可查询馆藏资料。' };
  } finally {
    clearTimeout(timeout);
  }
  const sources = [...result.answer.matchAll(/^(?:- (.+?)：|   展品入口：)(https?:\/\/\S+)$/gm)]
    .map(([, label, href]) => ({ label: label || '查看本站展品', href }));
  return { ...result, sources, mode: 'catalog' };
}
