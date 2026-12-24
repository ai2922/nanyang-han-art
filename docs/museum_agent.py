"""石上有汉 · 南阳汉画智能导览助手核心引擎（DeepSeek LLM + 馆藏知识库 + 确定性工具 + 自动降级）."""
import json
import logging
import os
from pathlib import Path
import re
import time
import unicodedata

logger = logging.getLogger('han-art-agent.engine')

EXHIBITION_URL = 'https://ai2922.github.io/nanyang-han-art/'
KB_PATH = Path(__file__).resolve().parent / 'guide-data.json'

STOPS = [
    {'id': 'feast-overview', 'exhibit': '《鸿门宴》画像石', 'step': '原石全景与横长构图', 'minutes': 5,
     'tip': '从右至左看按剑跪坐的项羽、拱手的刘邦与居中舞剑的项庄'},
    {'id': 'feast-rubbing', 'exhibit': '《鸿门宴》画像石', 'step': '拓片与左侧人物姿态辨析', 'minutes': 6,
     'tip': '切换拓片对照细部线条，结合《史记·项羽本纪》读鸿门宴紧张局势'},
    {'id': 'xu-upper', 'exhibit': '《许阿瞿画像石》', 'step': '上层童戏与东汉铜鸠车对照', 'minutes': 6,
     'tip': '观察减地浅浮雕与阴线刻技法，对照河南博物院东汉铜鸠车'},
    {'id': 'xu-lower', 'exhibit': '《许阿瞿画像石》', 'step': '下层百戏舞乐（盘鼓舞/跳丸/排箫）', 'minutes': 6,
     'tip': '切换下层局部放大，辨识击盘、飞剑跳丸与乐舞场面'},
    {'id': 'xu-inscription', 'exhibit': '《许阿瞿画像石》', 'step': '左侧 136 字阴刻铭文与建宁三年断代', 'minutes': 5,
     'tip': '切至拓片精读「年甫五岁，去离世荣」与建宁三年（公元170年）纪年'},
]

SYSTEM_PROMPT = """你是「石上有汉 · 南阳汉画智能导览助手」，服务于北京邮电大学《石上有汉 · 南阳汉画博物志》线上展览（https://ai2922.github.io/nanyang-han-art/），核心馆藏为南阳市汉画馆藏《鸿门宴》和《许阿瞿画像石》。

你的职责是理解用户的自然语言（支持口语、省略、歧义、噪声、多意图混合与插话），结合馆藏知识库输出严格 JSON 调用后端确定性导览工具。

可用 actions（数组，可一次执行多个）：
1. {"type": "set_style", "style": "通俗" | "学术" | "亲子"}
   - 记住用户的讲解风格偏好。
2. {"type": "clear_prefs"}
   - 清除讲解风格与收藏等记忆偏好，恢复默认「通俗」。
3. {"type": "plan_tour", "minutes": 整数(5-90), "focus": "全部" | "鸿门宴" | "许阿瞿"}
   - 按用户时间和兴趣规划路线。明确要求比较两件展品时 focus 用「全部」。若调用此工具，后端会附上路线、每站观察问题和链接，reply 只解释比较思路，不另列路线或时长。未提供时长时在 pending 中记录并追问。
4. {"type": "checkin", "stop_id": "feast-overview" | "feast-rubbing" | "xu-upper" | "xu-lower" | "xu-inscription"}
   - 标记某观展站点已完成打卡。
5. {"type": "bookmark", "topic": "知识点或文物名"}
   - 收藏某个文物知识点到长期记忆。
6. {"type": "set_exhibit", "exhibit": "鸿门宴" | "许阿瞿"}
   - 更新当前正在参观的展品状态。
7. {"type": "reset_session"}
   - 清空当前会话状态（保留长期记忆与收藏）。

输出严格合法 JSON（不要 markdown 代码块）：
{
  "actions": [...],
  "pending": null 或 {"intent": "plan_tour", "focus": "..."},
  "reply": "给用户的简洁中文回复（严格依据提供的馆藏资料回答，按当前风格偏好组织语言；若用户插话问字音/细节，答完后提醒可继续当前导览）"
}
"""


def load_kb():
    if KB_PATH.exists():
        return json.loads(KB_PATH.read_text(encoding='utf-8'))
    return {'sources': {}, 'entries': []}


def search_kb(query, kb):
    hits = []
    q = query.strip()
    for entry in kb.get('entries', []):
        score = sum(len(t) for t in entry.get('terms', []) if t in q)
        if score > 0:
            hits.append((score, entry))
    hits.sort(key=lambda x: x[0], reverse=True)
    results = []
    sources_map = kb.get('sources', {})
    used_sources = []
    for _, entry in hits[:3]:
        results.append(entry['answer'])
        for sid in entry.get('sources', []):
            if sid in sources_map and sid not in [s['id'] for s in used_sources]:
                used_sources.append({'id': sid, **sources_map[sid]})
    return results, used_sources


def build_tour(minutes, focus, visited):
    candidates = []
    for s in STOPS:
        if focus == '鸿门宴' and '鸿门宴' not in s['exhibit']:
            continue
        if focus == '许阿瞿' and '许阿瞿' not in s['exhibit']:
            continue
        if s['id'] not in visited:
            candidates.append(s)
    chosen = []
    used = 0
    if focus == '全部' and candidates:
        first = candidates[0]
        second = next((stop for stop in candidates if stop['exhibit'] != first['exhibit']), None)
        if second and first['minutes'] + second['minutes'] <= minutes:
            chosen = [first, second]
            used = first['minutes'] + second['minutes']
    for s in candidates:
        if s not in chosen and used + s['minutes'] <= minutes:
            chosen.append(s)
            used += s['minutes']
    return chosen, used


def _format_tour(tour, preference=None):
    if not tour:
        return ''
    anchors = {
        'feast-overview': 'feast-story', 'feast-rubbing': 'feast-detail',
        'xu-upper': 'aq-story', 'xu-lower': 'aq-story', 'xu-inscription': 'aq-story',
    }
    questions = {
        'feast-overview': '人物的手势和朝向怎样让你看出宴席上的紧张关系？',
        'feast-rubbing': '换成拓片后，哪条刻线最能帮助你辨认舞剑的动作？',
        'xu-upper': '你从哪些姿势看出孩子们正在玩耍？',
        'xu-lower': '哪一个动作让你分辨出乐舞与杂技？',
        'xu-inscription': '铭文补充了画面没有直接交代的哪条信息？',
    }
    reasons = {
        'feast-overview': '从整体构图辨认宴席中的人物关系',
        'feast-rubbing': '用拓片验证原石上较难辨认的动作',
        'xu-upper': '把画面中的童戏与同时代玩具联系起来',
        'xu-lower': '区分画面中的乐舞和杂技线索',
        'xu-inscription': '用纪年和铭文解释文物的年代与主人',
    }
    lines = ['【当前观展导览路线】']
    elapsed = 0
    for idx, s in enumerate(tour, 1):
        end = elapsed + s['minutes']
        lines.append(f"{idx}. 第 {elapsed}–{end} 分钟（{s['minutes']} 分钟）｜{s['exhibit']} · {s['step']}｜{s['tip']}")
        elapsed = end
        lines.append(f"   展品入口：{EXHIBITION_URL}#{anchors[s['id']]}")
        lines.append(f"   观察问题：{questions[s['id']]}")
        if preference and '为什么' in preference:
            lines.append(f"   看什么：{s['tip']}。为什么值得看：{reasons[s['id']]}。")
        if preference and any(word in preference for word in ('拍照', '拍摄')):
            lines.append(f"   拍照看点（馆方允许时）：{s['tip']}")
    return '\n'.join(lines)


def _format_sources(sources):
    if not sources:
        return f'展览地址：{EXHIBITION_URL}'
    lines = ['【参考出处】']
    for s in sources[:3]:
        href = s['href']
        if href.startswith('#'):
            href = EXHIBITION_URL + href
        lines.append(f"- {s['label']}：{href}")
    return '\n'.join(lines)


def _apply_actions(profile, session, actions):
    for act in actions or []:
        if not isinstance(act, dict):
            continue
        kind = act.get('type')
        if kind == 'reset_session':
            session.clear()
        elif kind == 'clear_prefs':
            profile['style'] = '通俗'
            profile['bookmarks'] = []
        elif kind == 'set_style':
            style = act.get('style')
            if style in {'通俗', '学术', '亲子'}:
                profile['style'] = style
        elif kind == 'plan_tour':
            mins = act.get('minutes')
            focus = act.get('focus') or '全部'
            if type(mins) is int and 5 <= mins <= 90 and focus in ('全部', '鸿门宴', '许阿瞿'):
                tour, _ = build_tour(mins, focus, set(profile.get('visited', [])))
                session['tour'] = tour
                session['tour_focus'] = focus
                session.pop('pending', None)
        elif kind == 'checkin':
            sid = act.get('stop_id')
            if sid in {stop['id'] for stop in STOPS} and sid not in profile['visited']:
                profile['visited'].append(sid)
            if session.get('tour'):
                session['tour'] = [s for s in session['tour'] if s['id'] != sid]
        elif kind == 'bookmark':
            topic = str(act.get('topic') or '').strip()
            if topic and topic not in profile['bookmarks']:
                profile['bookmarks'].append(topic)
        elif kind == 'set_exhibit':
            ex = act.get('exhibit')
            if ex in ('鸿门宴', '许阿瞿'):
                session['current_exhibit'] = ex


def _related_facts(text, kb):
    if '瞿' in text and any(word in text for word in ('怎么读', '读音', '字音', '几岁', '年龄')):
        facts, sources = search_kb('瞿字怎么读 年甫五岁', kb)
        if facts:
            return '\n\n' + '\n'.join(facts) + '\n\n' + _format_sources(sources)
    if '鸿门宴' in text and any(word in text for word in ('人物', '辨析')):
        facts, sources = search_kb('鸿门宴 人物 剑舞', kb)
        if facts:
            return '\n\n' + facts[0] + '\n\n' + _format_sources(sources)
    return ''


def _fallback_respond(profile, session, message, kb):
    text = unicodedata.normalize('NFKC', message).strip().rstrip('。!?！ ')
    if text in {'重置对话', '新对话'}:
        session.clear()
        profile.pop('latest_tour', None)
        return '已清空当前观展会话状态，你的讲解风格偏好与收藏记录已保留。'
    if text == '清除记忆':
        profile.update(style='通俗', bookmarks=[], visited=[])
        profile.pop('route_preference', None)
        session.clear()
        profile.pop('latest_tour', None)
        return '已清除讲解偏好、收藏、打卡记录和当前导览。'
    if '清除偏好' in text:
        profile['style'] = '通俗'
        profile['bookmarks'] = []
        return '已清除讲解风格与收藏记忆，恢复默认「通俗」风格。'
    if '查看偏好' in text or '查看记忆' in text:
        bm = '、'.join(profile['bookmarks']) if profile['bookmarks'] else '暂无'
        route = profile.get('route_preference', '暂无')
        return f"当前讲解风格：{profile['style']}；已收藏知识点：{bm}；已打卡站点数：{len(profile['visited'])}；路线约定：{route}。"
    if any(word in text for word in ('忘掉', '忘记', '取消习惯', '先不用', '不再沿用', '删掉')) and any(
        word in text for word in ('习惯', '约定', '偏好', '那条')
    ):
        profile.pop('route_preference', None)
        if any(word in text for word in ('结束', '取消任务', '重置', '到此为止', '到此结束')):
            session.clear()
            profile.pop('latest_tour', None)
        return '已忘掉此前保存的路线习惯，当前没有需要沿用的路线约定。其他偏好、收藏和打卡保留。'
    if any(word in text for word in ('还记得', '约定了什么', '需要沿用', '查看路线习惯')):
        preference = profile.get('route_preference')
        if preference:
            memory = f'跨会话记忆来自你之前明确要求保存的原话：「{preference}」。'
        else:
            memory = '当前没有保存的路线约定，无需沿用以前的路线习惯。'
        facts = _related_facts(text, kb)
        if not facts and any(word in text for word in ('图书角', '借阅安排', '公告栏')):
            facts = '\n\n图书角安排是新任务。请粘贴安排正文，我可以整理成三条公告要点。'
        return memory + facts
    habit = re.search(r'(?:以后|今后|下次)[^。；;]{2,160}', message)
    if habit and any(word in text for word in ('每站', '路线', '停留')):
        profile['route_preference'] = habit.group(0)
    previous = session.get('tour') or profile.get('latest_tour') or []
    if any(word in text for word in ('开门', '穿什么鞋', '穿什么衣服', '几点开放')):
        if any(word in text for word in ('开门', '几点开放')):
            return '馆藏资料没有当前开放时间，请以南阳市汉画馆当日公告为准。之前的导览安排已保留。'
        return '建议穿方便步行的鞋，根据当天气温搭配衣物。之前的导览安排已保留。'
    if ('路线' in text or previous) and any(word in text for word in ('具体想改', '哪里需要调整', '哪部分', '改哪里', '哪一处', '哪一段', '先问问我', '先别急着改')):
        session['pending'] = {'intent': 'revise_tour', 'focus': session.get('tour_focus', '全部')}
        order = ' → '.join(dict.fromkeys(stop['exhibit'] for stop in previous))
        context = f'上一版路线是 {order}。' if order else ''
        return context + '你想改哪一站，或调整参观顺序、总时长还是每站停留时间？已有路线先保留。'
    if any(word in text for word in ('回到刚才', '按你调整后', '最终路线', '路线完整给我', '现在做到哪', '接着往下')):
        if previous:
            pref = profile.get('route_preference')
            acknowledgment = f'沿用你此前保存的路线习惯：「{pref}」。\n' if pref else ''
            session.pop('pending', None)
            return (acknowledgment + '继续使用已确认的路线，展品和各站时间如下。\n'
                    + _format_tour(previous, pref) + _related_facts(text, kb))
    style_ack = ''
    for style in ('学术', '亲子', '通俗'):
        if style in text and any(k in text for k in ('风格', '模式', '切换', '改成', '用')):
            profile['style'] = style
            style_ack = f'已记住「{style}」讲解偏好。\n'
            break
    pending = session.get('pending') or {}
    focus = next((name for name in ('鸿门宴', '许阿瞿') if name in text), None)
    if '鸿门宴' in text and '许阿瞿' in text:
        focus = '全部'
    if any(word in text for word in ('看不到', '不开放', '跳过', '暂时关闭')):
        if '鸿门宴' in text and '许阿瞿' not in text:
            focus = '许阿瞿'
        elif '许阿瞿' in text and '鸿门宴' not in text:
            focus = '鸿门宴'
    if '整条路线' in text and previous and not any(word in text for word in ('看不到', '跳过')):
        focus = '全部' if len({stop['exhibit'] for stop in previous}) > 1 else focus
    m = (re.search(r'(?:总时长|总共|一共)(?:仍然|仍|还是|控制在|是|为|：|:|在|不超过| )*(\d+)\s*分(?:钟)?', text)
         or re.search(r'(?:压缩成|缩短到|改成|改为|只能停留)\s*(\d+)\s*分(?:钟)?', text)
         or re.search(r'(\d+)\s*分(?:钟)?', text))
    if not m and re.fullmatch(r'\d+', text) and pending.get('intent') == 'plan_tour':
        m = re.fullmatch(r'(\d+)', text)
    wants_tour = (bool(m) and focus == '全部') or text not in {'查看路线', '继续导览', '查看进度'} and any(k in text for k in ('路线', '规划', '导览', '怎么逛', '参观', '重排', '改成'))
    if (wants_tour and not any(k in text for k in ('最终路线', '完整版', '现在做到哪一步'))) or (pending.get('intent') == 'plan_tour' and m):
        focus = focus or pending.get('focus') or session.get('tour_focus') or '全部'
        if not m:
            session['pending'] = {'intent': 'plan_tour', 'focus': focus}
            return style_ack + '好的，我可以为你规划《石上有汉》观展路线！请问你大概有多少分钟时间？（例如 15 分钟或 30 分钟）'
        mins = int(m.group(1))
        if not 5 <= mins <= 90:
            session['pending'] = {'intent': 'plan_tour', 'focus': focus}
            return '请告诉我 5 至 90 分钟内的参观时长。'
        visited = set(profile.get('visited', []))
        first_xu = bool(re.search(r'从.{0,5}许阿瞿.{0,8}开始|先看.{0,3}许阿瞿', text))
        reserved = re.search(r'(?:最后|末尾)留?(\d+)\s*分钟看拓片', text)
        if first_xu and len({stop['exhibit'] for stop in previous}) > 1:
            focus = '全部'
        if reserved and focus in ('全部', '鸿门宴') and 'feast-rubbing' not in visited:
            minutes_for_rubbing = int(reserved.group(1))
            if 0 < minutes_for_rubbing < mins:
                stop = next(stop for stop in STOPS if stop['id'] == 'feast-rubbing')
                tour, used = build_tour(mins - minutes_for_rubbing, focus, visited | {stop['id']})
                if first_xu:
                    tour.sort(key=lambda stop: '许阿瞿' not in stop['exhibit'])
                tour.append({**stop, 'minutes': minutes_for_rubbing})
                used += minutes_for_rubbing
            else:
                return '预留的拓片时间需要少于总时长。你希望给拓片留几分钟？'
        else:
            tour, used = build_tour(mins, focus, visited)
            if first_xu:
                tour.sort(key=lambda stop: '许阿瞿' not in stop['exhibit'])
        if ('鸿门宴' in text and '许阿瞿' in text and '缩短' in text
            and any(word in text for word in ('省下', '加到', '留给'))):
            feast_idx = next((i for i, stop in enumerate(tour) if '鸿门宴' in stop['exhibit'] and stop['minutes'] > 2), None)
            xu_idx = next((i for i, stop in enumerate(tour) if '许阿瞿' in stop['exhibit']), None)
            if feast_idx is not None and xu_idx is not None:
                tour[feast_idx] = {**tour[feast_idx], 'minutes': tour[feast_idx]['minutes'] - 2}
                tour[xu_idx] = {**tour[xu_idx], 'minutes': tour[xu_idx]['minutes'] + 2 + mins - used}
                used = mins
                style_ack += '已缩短鸿门宴站 2 分钟，将腾出的时间和剩余时间留给许阿瞿画像石。\n'
        if pending.get('intent') == 'revise_tour' or (previous and any(
            word in text for word in ('调整', '重做', '重排', '改成', '缩短')
        )):
            order = ' → '.join(dict.fromkeys(stop['exhibit'] for stop in tour))
            style_ack += f"按你刚补充的要求，已把路线调整为 {order}，总时间上限 {mins} 分钟。\n"
        session['tour'] = tour
        session['tour_focus'] = focus
        profile['latest_tour'] = tour
        session.pop('pending', None)
        if not tour:
            return '当前时长内没有可安排的未参观站点。可以增加时长或换一件展品。'
        if habit:
            style_ack += f"已保存路线习惯：「{profile['route_preference']}」。\n"
        elif profile.get('route_preference'):
            style_ack += f"沿用此前保存的路线习惯：「{profile['route_preference']}」。\n"
        return style_ack + f'已为你规划约 {used} 分钟的观展路线（可用 {mins} 分钟）：\n' + _format_tour(tour, profile.get('route_preference')) + '\n\n' + _format_sources(search_kb(text, kb)[1]) + _related_facts(text, kb)

    if (text in {'查看路线', '继续导览', '查看进度'}
        or any(k in text for k in ('最终路线', '完整版', '现在做到哪一步'))):
        if pending:
            return f"路线范围为「{pending['focus']}」，还需要参观时长。"
        return _format_tour(session.get('tour'), profile.get('route_preference')) or '当前没有尚待参观的路线站点。'
    if text in {'打卡', '看完这一站'} and session.get('tour'):
        stop = session['tour'][0]
        _apply_actions(profile, session, [{'type': 'checkin', 'stop_id': stop['id']}])
        return f"已完成「{stop['step']}」。\n" + (_format_tour(session['tour']) or '本次路线已完成。')
    if text.startswith('收藏') and text[2:].strip():
        topic = text[2:].strip()[:80]
        _apply_actions(profile, session, [{'type': 'bookmark', 'topic': topic}])
        return f'已收藏「{topic}」，可以输入「查看偏好」确认。'
    answers, sources = search_kb(text, kb)
    if answers:
        follow_up = '\n\n你也可以继续告诉我有多少分钟，我会接着规划原路线。' if pending else ''
        return style_ack + '\n'.join(answers) + '\n\n' + _format_sources(sources) + follow_up
    if style_ack:
        return style_ack.strip()
    return (
        '欢迎来到「石上有汉 · 南阳汉画智能导览助手」！\n'
        '你可以向我提问《鸿门宴》《许阿瞿画像石》、原石与拓片对比、「瞿」字读音，'
        '或让我按你的时间规划观展路线、切换「通俗/学术/亲子」讲解风格。\n'
        f'线上展览：{EXHIBITION_URL}'
    )


def respond(profile, session, message, *, use_model=True):
    profile.setdefault('style', '通俗')
    profile.setdefault('bookmarks', [])
    profile.setdefault('visited', [])
    kb = load_kb()
    answers, sources = search_kb(message, kb)

    if not use_model or (re.search(r'\d+\s*分钟', message) and (
        ('鸿门宴' in message and '许阿瞿' in message)
        or any(word in message for word in ('路线', '导览', '重排', '改成'))
        or (session.get('pending') or {}).get('intent') == 'plan_tour'
    )):
        return _fallback_respond(profile, session, message, kb)

    api_key = os.environ.get('DEEPSEEK_API_KEY') or os.environ.get('LLM_API_KEY')
    if not api_key:
        return _fallback_respond(profile, session, message, kb)

    import httpx

    base_url = os.environ.get('LLM_BASE_URL', 'https://api.deepseek.com').rstrip('/')
    model = os.environ.get('LLM_MODEL', 'deepseek-chat')

    state_ctx = json.dumps({
        'style_preference': profile['style'],
        'bookmarks': profile['bookmarks'],
        'visited_stops': profile['visited'],
        'current_exhibit': session.get('current_exhibit'),
        'pending': session.get('pending'),
        'matched_kb_facts': answers,
    }, ensure_ascii=False)

    history = session.get('history', [])[-8:]
    messages = [
        {'role': 'system', 'content': SYSTEM_PROMPT},
        {'role': 'system', 'content': f'当前馆藏检索与用户状态：{state_ctx}'},
        *history,
        {'role': 'user', 'content': message},
    ]

    data = None
    for attempt in range(2):
        try:
            with httpx.Client(timeout=12.0, trust_env=False) as client:
                r = client.post(
                    f'{base_url}/chat/completions',
                    headers={'Authorization': f'Bearer {api_key}', 'Content-Type': 'application/json'},
                    json={
                        'model': model,
                        'messages': messages,
                        'temperature': 0.2,
                        'response_format': {'type': 'json_object'},
                    },
                )
                r.raise_for_status()
                content = r.json()['choices'][0]['message']['content'].strip()
                if content.startswith('```'):
                    content = content.split('\n', 1)[-1].rsplit('```', 1)[0].strip()
                start_idx = content.find('{')
                if start_idx != -1:
                    content = content[start_idx:]
                data, _ = json.JSONDecoder().raw_decode(content)
                if not isinstance(data, dict) or not isinstance(data.get('actions'), list):
                    data = None
                    raise ValueError('Invalid guide response structure')
                break
        except Exception as exc:
            logger.warning('DeepSeek failed (attempt %d): %s', attempt + 1, exc)
            if attempt == 0:
                time.sleep(0.5)

    if data is None:
        return _fallback_respond(profile, session, message, kb)

    actions = data['actions']
    if '鸿门宴' in message and '许阿瞿' in message:
        for action in actions:
            if isinstance(action, dict) and action.get('type') == 'plan_tour':
                action['focus'] = '全部'
    _apply_actions(profile, session, actions)
    if 'pending' in data:
        pending = data['pending']
        if isinstance(pending, dict) and pending.get('intent') == 'plan_tour':
            focus = pending.get('focus')
            session['pending'] = {
                'intent': 'plan_tour',
                'focus': focus if focus in ('全部', '鸿门宴', '许阿瞿') else '全部',
            }
        else:
            session.pop('pending', None)

    parts = [str(data.get('reply') or '').strip() or '已为你处理导览请求。']
    if any(isinstance(a, dict) and a.get('type') == 'plan_tour' for a in (data.get('actions') or [])):
        if session.get('tour'):
            parts.append(_format_tour(session['tour']))
    if sources:
        parts.append(_format_sources(sources))
    elif EXHIBITION_URL not in parts[0]:
        parts.append(f'线上展览：{EXHIBITION_URL}')

    reply = '\n\n'.join(parts)
    hist = session.setdefault('history', [])
    hist.append({'role': 'user', 'content': message})
    hist.append({'role': 'assistant', 'content': reply})
    if len(hist) > 12:
        session['history'] = hist[-12:]
    return reply

