const runtimeUrl = 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.mjs';
let engine;

async function loadEngine() {
  const filenames = ['museum_agent.py', 'guide-data.json'];
  const [module, ...files] = await Promise.all([
    import(runtimeUrl),
    ...filenames.map(async name => {
      const response = await fetch(new URL(name, import.meta.url), { cache: 'no-cache' });
      if (!response.ok) throw new Error('Failed to load ' + name);
      return new Uint8Array(await response.arrayBuffer());
    })
  ]);
  const runtime = await module.loadPyodide();
  filenames.forEach((name, index) => runtime.FS.writeFile(name, files[index]));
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
  engine ||= loadEngine().catch(error => {
    engine = undefined;
    throw error;
  });
  const run = await engine;
  const result = JSON.parse(run(question, JSON.stringify(state)));
  const sources = [...result.answer.matchAll(/^(?:- (.+?)：|   展品入口：)(https?:\/\/\S+)$/gm)]
    .map(([, label, href]) => ({ label: label || '查看本站展品', href }));
  return { ...result, sources, mode: 'catalog' };
}
