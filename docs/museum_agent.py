"""石上有汉 · 南阳汉画智能导览助手核心引擎（DeepSeek LLM + 馆藏知识库 + 确定性工具 + 自动降级）."""

import json
import logging
import os
import re
import time
import unicodedata
from functools import lru_cache
from pathlib import Path

logger = logging.getLogger("han-art-agent.engine")

EXHIBITION_URL = "https://ai2922.github.io/nanyang-han-art/"
KB_PATH = Path(__file__).resolve().parent / "guide-data.json"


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


@lru_cache(maxsize=1)
def load_kb():
    # The catalog is read-only. User state contains only IDs and independent route copies.
    return json.loads(KB_PATH.read_text(encoding="utf-8"))


KB = load_kb()
STOPS = KB["stops"]
ALL_STOPS = {row["id"]: row for row in STOPS}
TOPICS = {row["id"]: row for row in KB["entries"]}
BASE_IDS = [s["id"] for s in STOPS if s["anchor"]]


def _norm(q):
    q = unicodedata.normalize("NFKC", q).lower()
    q = (
        q.replace("許阿瞿", "许阿瞿")
        .replace("鴻門宴", "鸿门宴")
        .replace("许阿渠", "许阿瞿")
    )
    q = (
        q.replace("画像石头", "画像石")
        .replace("许阿瞿的瞿", "许阿瞿瞿")
        .replace("是怎么", "怎么")
    )
    return re.sub(r"[\s《》「」“”‘’、，。！？?!,.:：；;（）()的]", "", q)


@lru_cache(maxsize=2048)
def _term(token):
    """Cache catalog phrases only. Never cache a visitor's question."""
    return _norm(token)


def _mentions(q, kb):
    found = []
    for oid, o in kb["objects"].items():
        hits = [(q.index(t), -len(t), oid) for t in o["aliases"] if t in q]
        if hits:
            found.append(min(hits))
    return [v[-1] for v in sorted(found)]


def _sources(ids, kb=KB):
    return [dict(id=i, **kb["sources"][i]) for i in dict.fromkeys(ids)]


def _next_topic(last, context):
    # Follow unused direct links first. A second hop avoids sending the
    # visitor back and forth between two related questions.
    recent = set(context.get("catalog_recent", ())) | {last}
    related = TOPICS.get(last, {}).get("related", [])
    for tid in related:
        if tid not in recent:
            return TOPICS[tid]
    for tid in related:
        for other in TOPICS[tid]["related"]:
            if other not in recent:
                return TOPICS[other]
    return None


def _rank(q, kb, context=None):
    """Prioritize specific clues, preserve the selected object across follow-ups."""
    q = _norm(q)
    context = context or {}
    names = _mentions(q, kb)
    previous = context.get("catalog_object")
    last = context.get("catalog_id")
    focus = names[0] if names else previous
    if not q:
        return []
    if re.fullmatch(
        r"(再讲一个|接着讲|继续讲|下一条|下一个知识点|多讲一点|展开讲讲|还有呢|接着说|再说说|继续说|展开|详细点|再详细点|还有吗)",
        q,
    ):
        nxt = _next_topic(last, context)
        return [nxt] if nxt else []
    for row in kb["entries"]:
        if _term(row["title"]) == q:
            return [row]
    both = set(names) >= {"feast", "xu"} or re.search(
        r"两[件块幅方个种]|二者|这两|两者|两幅画|都[有刻用]", q
    )

    def one(id):
        return [TOPICS[id]]

    if ("feast" in names and "peach" in names) or ("鸿门宴" in q and "二桃" in q):
        return one("compareStory")
    if re.search("年龄|几岁|多少岁|多大去世", q) and re.search("几个字|多少字|多长", q):
        return one("age") + one("inscription")
    if re.search(
        "方框|方块符号|空白格|□|缺字|漫漶|缺了几个字|多少字看不清|字迹.*模糊", q
    ):
        if re.search("总共|一共|全文|总字数", q):
            return one("inscription") + one("gaps")
        return one("gaps")
    if (
        re.search("守|挡|救|护", q)
        and re.search("项伯", q)
        and re.search("为啥|为什么|为何", q)
    ):
        return one("uncle")
    if focus == "xu" and ("名字" in q and "哪" in q or "谁是他" in q):
        return one("name")
    if "cuju" in names and "pitch" in names:
        return one("compareGames")
    if re.search("画像石(是什么做|是什么材料|用什么石)|石灰岩|拓片.*材质", q):
        return one("materials")
    if re.search("几[个名]孩子|几[个名]儿童|几[个名]小孩|几个小朋友|多少个孩子", q):
        return one("children")
    if re.search("两[件幅方块].*(技法|刻法|雕刻|刀法)", q):
        return one("carving") + one("rub")
    if focus == "xu" and re.search("下层.*剑|杂技.*剑|剑.*杂技", q):
        return one("balls")
    if (
        re.search("墓.*(生活|宴饮|画像|图案|升仙|神话)|生活.*墓|墓里.*刻", q)
        and re.search("为什么|为何|用意|有什么意义", q)
        and not names
    ):
        return one("life")
    if (
        focus == "xu"
        and re.search("为什么|为何", q)
        and re.search("游戏|乐舞|热闹|快乐|玩耍", q)
    ):
        return one("grief")
    if (
        focus == "feast"
        and re.search("樊哙|张良|范增", q)
        and re.search("在哪|哪位|画里有|是不是图|图里有|能找|能看", q)
    ):
        return one("servants")
    if re.search("汉代.*足球|汉朝.*足球|古人.*足球", q):
        return one("ballgame")
    if focus == "dance" and re.search("倒立|滑稽|俳优|右门楣", q):
        return one("stageRight")
    if both or ("舞剑" in q and ("跳丸" in q or "飞剑" in q or "盘鼓" in q)):
        if (
            "剑" in q
            and not re.search("盘鼓|舞蹈", q)
            and re.search("剑.*剑|都有剑|都用剑|有剑|剑有什么|跳丸", q)
        ):
            return one("compareSword")
        if re.search("舞|跳舞|表演", q) and not re.search("几把剑|几个球|几个人", q):
            return one("compareDance")
        if re.search("证据|互证|史料|文字|依据", q):
            return one("compareText")
        if set(names) >= {"feast", "xu"} or re.search(
            "两[块幅方件](?:文物|画像石|藏品|汉画|展品|石头|作品)", q
        ):
            return one("pair")
    if (
        re.search("瞿|许阿渠", q)
        and re.search("读|念|拼音|发音|几声", q)
        and not re.search("读图|解读|读懂|怎么读铭文|释读", q)
    ):
        return one("sound") + (one("age") if re.search("岁|年龄|年纪|多大", q) else [])
    if (
        focus == "xu"
        and re.search("鸠车|小车|玩具", q)
        and re.search("哪|在上|图中位置", q)
    ):
        return one("toy")
    if re.search("鸟|鸠车", q) and re.search(
        "两只|哪一?只|飞起|活[鸟的]?吗|是不是活|有轮|为啥|怎么看出|怎么知道", q
    ):
        return one("birds")
    if re.search("鸠车|铜车|鸟车", q) and re.search(
        "同一|材质|铜做|真有|是不是真的|实物", q
    ):
        return one("bronze")
    if (
        re.search("汉画馆|博物馆|馆里|馆内|南阳", q)
        and re.search("天文|星象|星空|天上|神话|星宿", q)
        and not names
    ):
        return one("astronomy")
    if re.search("舞剑|项庄", q) and re.search(
        "左边|旁边|旁那|身旁|左侧|掩护|保护|挡住", q
    ):
        return one("shield")
    if re.search("上层左|上层.*坐|榻上.*谁|哪一个.*许阿瞿|坐着.*叫|上面.*名字", q):
        return one("name")
    if focus == "xu" and re.search("左边是谁|左侧是谁|左边孩子|坐着是谁", q):
        return one("name")
    if focus == "xu" and re.search("左边写|左侧写|左边刻|左边一排|字写", q):
        return one("inscription")
    if (
        re.search("史记|鸿门宴|画像|画中", q)
        and re.search("一定|确定|认出来|凭什么|判断|依据|怎么知道|认定", q)
        and focus == "feast"
    ):
        return one("who")
    if focus == "feast" and re.search(
        "多少人|几名|认人|人物有谁|都有什么人|有哪些人物|分别是谁", q
    ):
        return one("six")
    if (
        re.search("图上|画中|画里|画像|石上|其中", q)
        and re.search("范增|樊哙|张良", q)
        and re.search("哪|有|能看", q)
    ):
        return one("servants")
    if focus == "xu" and re.search(
        "哪(个|位).*孩子|谁是画中|画中.*主角|中.*是谁|怎么知道.*名字", q
    ):
        return one("name")
    if (
        focus == "xu"
        and re.search("小孩|孩子|儿童|玩什么|玩啥", q)
        and re.search("干什么|在玩|做什么|玩啥|玩什么", q)
    ):
        return one("toy")
    if re.search("谁保护|谁救了|谁帮了|救了刘邦|谁挡", q):
        return one("shield")
    if (
        re.search("为啥|为什么|怎么会|为何", q)
        and re.search("帮|保护|掩护|救", q)
        and ("项伯" in q or last == "shield")
    ):
        return one("uncle")
    if (
        re.search("死|去世|年龄|多大|年纪", q)
        and re.search("孩子|小孩|小朋友|阿瞿|他", q)
        and "尺寸" not in q
        and not re.search("病|死因|为什么|怎么死", q)
    ):
        return one("age")
    if focus == "xu" and re.search("谁在玩|孩子们在干|在做什么游戏|小孩在干", q):
        return one("toy")
    if last in ("name", "age", "grief") and "多大" in q and not names and "它" not in q:
        return one("age")
    if re.search("铭文|悼|墓|去世|丧|纪念|悲", q) and re.search(
        "热闹|快乐|欢快|开心|欢乐|为什么.*(游戏|乐舞|百戏)", q
    ):
        return one("grief")
    if re.search("出土|为什么|如何|怎么|铜钱", q) and re.search(
        "二次|再用|再利用|三国|墓顶|原墓|更晚|用过两次", q
    ):
        return one("reuse")
    if focus == "stars" and re.search("白虎|老虎|有只虎|有虎", q):
        return one("tiger")
    if focus == "cuju" and re.search("足球|比赛|现代|规则|一样", q):
        return one("ballgame")
    if focus == "xu" and re.search(
        "生病|什么病|怎么死|为何去世|为什么去世|身故|死因", q
    ):
        return one("grief")
    if (
        re.search("汉代|古代|古人|汉朝", q)
        and re.search("小孩|儿童|小朋友|孩子", q)
        and re.search("玩|游戏", q)
    ):
        return one("toy")
    candidates = []
    explicit = set(names)
    for row in kb["entries"]:
        id = row["id"]
        objs = set(row["objects"])
        if explicit and objs and not explicit.intersection(objs):
            continue
        if id in kb["objects"]:
            if id in names:
                candidates.append((2 if id == focus else 1, row))
            continue
        hits = {term for term in row["terms"] if _term(term) in q}
        if not hits:
            continue
        if (
            not explicit
            and focus
            and objs
            and focus not in objs
            and all(
                h
                in {
                    "怎么确定",
                    "怎么认出",
                    "证据",
                    "依据",
                    "在哪里",
                    "左边是谁",
                    "右边是谁",
                    "哪一年",
                    "为什么刻",
                    "年龄",
                    "出土",
                    "出土地点",
                    "年代",
                    "文字",
                    "怎么走的",
                    "身份",
                    "历史故事",
                    "乐器",
                    "为什么叫",
                    "跳舞",
                    "舞蹈",
                    "出现",
                    "谁是谁",
                }
                for h in hits
            )
        ):
            continue
        best = max(len(t) for t in hits)
        weight = (
            best * 3 + min(3, len(hits) - 1) + (2 if focus and focus in objs else 0)
        )
        if id in ("museum", "how", "pair") and names:
            weight = 0
        if weight:
            candidates.append((weight, row))
    candidates.sort(key=lambda pair: -pair[0])
    if not candidates:
        return []
    selected = [candidates[0][1]]
    # Two concrete facts requested in one utterance, not a dump of the next FAQ hits.
    if re.search(
        "和|又|还有|以及|顺便|分别|几岁|多少岁|哪里|多大|几把|几个|多少字|哪年", q
    ):
        for score, row in candidates[1:]:
            if (
                score >= 6
                and row["id"] not in kb["objects"]
                and row["id"] not in ("how", "museum", "pair")
                and row["id"] not in selected[0]["related"][:1]
            ) and set(row["objects"]) & set(selected[0]["objects"]):
                selected.append(row)
                break
    return selected


def search_kb(query, kb):
    rows = _rank(query, kb)
    return [row["answer"] for row in rows], _sources(
        [s for row in rows for s in row["sources"]], kb
    )


def _describe(q, kb, session, style):
    query = _norm(q)
    ids = _mentions(query, kb)
    last = session.get("catalog_id")
    active = ids[0] if ids else session.get("catalog_object")
    if (
        not ids
        and last in ("toy", "birds", "bronze", "dove")
        and re.search("它|实物|多大|哪里|在哪|多长|多高|收藏|多重", query)
    ):
        active = "dove"
    if (
        re.search(
            "文物|图录|馆里|馆内|汉画馆|藏品|知识库|展品|能问|能看|目录|有哪些画像石",
            query,
        )
        and re.search(
            "还有哪些|都有什么|都有啥|哪些藏品|哪些展品|馆藏目录|知识库目录|馆藏清单|有哪几件|有什么藏品|能问什么|展品目录|还能看什么|有哪些文物|有哪些画像石",
            query,
        )
        and not re.search("天文|星象|神话|乐舞|历史故事|体育", query)
    ):
        groups = {}
        for o in kb["objects"].values():
            groups.setdefault(o["kind"], []).append(o["name"])
        return (
            "\n".join(
                f"{label}：{'、'.join(names)}。" for label, names in groups.items()
            )
            + "\n可以选一个名字，或问“牛郎织女中间为什么有白虎？”"
        )
    if re.search("鸠车|鸟车", query) and re.search(
        "多大|长度|厘米|尺寸|收藏地|藏在哪|多高|多长", query
    ):
        active = "dove"
    if len(ids) > 1 and re.search(
        "年代|分别藏|分别.*多大|分别.*大小|分别.*尺寸|哪个朝代|分别.*出土|各自.*年代",
        query,
    ):
        objs = [kb["objects"][i] for i in ids]
        lines = [
            "《"
            + o["name"]
            + "》："
            + "，".join(v for v in (o["period"], o["collection"], o["scale"]) if v)
            + "。"
            for o in objs
        ]
        return (
            "\n".join(lines)
            + "\n\n"
            + _format_sources(_sources([s for o in objs for s in o["sources"]]))
        )
    if query in (
        "它呢",
        "他呢",
        "然后呢",
        "再详细说说",
        "能详细讲讲吗",
        "继续讲解",
        "继续介绍",
        "多说一点",
    ):
        query = "下一条"
        q = "下一条"
    if (
        last in TOPICS
        and not ids
        and re.fullmatch(
            "依据呢|怎么看出来[呢吗]?|有什么依据|怎么知道[的呢]?|有证据吗|出处呢|来源|出处|给我出处|有什么证据|有来源吗|有出处吗|怎么证明",
            query,
        )
    ):
        r = TOPICS[last]
        return (
            r["answer"]
            + ("\n核对线索：" + r["look"] if r["look"] else "")
            + "\n\n"
            + _format_sources(_sources(r["sources"]))
        )
    if re.search(
        "开馆|几点开|门票|票价|预约|闭馆时间|开放时间|周一开|停止入场|联系电话|今天.*开放|现在.*展出|实时客流|营业时间|周几开放|停车场|几号厅|具体楼层|在哪个展厅|几楼",
        query,
    ):
        return (
            "馆藏图录没有实时开放、票务或展厅调整信息。行前请核对南阳市汉画馆当日公告。"
            + ("之前的导览安排已保留。" if session.get("tour") else "")
        )
    if re.search(
        "重量|多重|价格|估价|值多少|出售价|编号|藏品号|登记号|作者是谁|谁刻|工匠名字|用什么颜料",
        query,
    ):
        return "现有图录没有给出这项信息。可以核对藏地、出土记录或已公布的尺寸。" + (
            "\n\n" + _format_sources(_sources(kb["objects"][active]["sources"]))
            if active
            else ""
        )
    if (
        not ids
        and last in ("birds", "toy", "bronze")
        and re.search("铜做|铜制|铜的|同一件|同一辆|材质|实物", query)
        and not re.search("尺寸|多少|多[大长宽高]|哪里|在哪|哪个馆", query)
    ):
        return _describe("铜鸠车是同一件吗", kb, session, style)
    if (
        active == "xu"
        and re.search("许阿瞿多大|他有多大|小孩多大|孩子有多大", query)
        and not re.search("尺寸|石头|石刻", query)
    ):
        q = "年甫五岁"
        query = "年甫五岁"
    if (
        active
        and re.search(
            "长宽|尺寸|多高|多厚|多宽|多长|厘米|有多大|^多大|它多大|实物.*多大|多大尺寸|什么材质石|哪个朝代|哪一年刻|藏在|在哪里|在哪儿|在哪个馆|收藏地|现藏|哪个博物馆|什么年代|哪个朝代|什么时期|哪一?年出土|哪[里儿]出土|出土地|档案|大小是多少|实物多大|在哪收藏",
            query,
        )
        and not re.search(
            "上层|下层|鸠车在哪|图里|画像中|他多大|几岁|去世|孩子多大|名字|铭文|左边|右边|人物|谁在|牛郎在哪|织女在哪|同一|字在哪|指向|在画|在图|在石|脚下|怎么知道|怎么确定",
            query,
        )
    ):
        obj = kb["objects"][active]
        session.update(catalog_object=active, catalog_id=active)
        values = [obj["period"], obj["place"], obj["collection"], obj["scale"]]
        if not obj["scale"] and re.search("多[大长宽高厚]|长宽|尺寸|厘米", query):
            values.append("本条所据资料没有给出可核实的尺寸")
        return (
            "《"
            + obj["name"]
            + "》："
            + "，".join(x for x in values if x)
            + "。\n\n"
            + _format_sources(_sources(obj["sources"]))
        )
    if not active and re.fullmatch(
        "它?在(哪|哪里|哪儿)|它?多大|多长|什么年代|它?是什么年代|左边是谁|多大尺寸|哪一年|出土于哪里",
        query,
    ):
        return "你指的是《鸿门宴》、许阿瞿画像石，还是另一件文物？给我一个名字或画面细节就能接着查。"
    rows = _rank(q, kb, session)
    if not rows:
        return ""
    r = rows[0]
    if r["id"] in kb["objects"] and re.search(
        "天气|电话|地铁|怎么坐车|酒店|身高|精确|生日|身份证|配方|体重|背面写|哪个村|父亲叫|母亲叫|父母叫什么|作者|多少钱|市场价|生辰",
        query,
    ):
        return "这项信息在现有资料里没有记载。可以换问画中人物、题记或实物对照。"
    oid = next(iter(r["objects"]), None)
    if len(r["objects"]) > 1 and r["topic"] == "跨展品对读":
        oid = None
    session.update(catalog_id=r["id"], catalog_object=oid)
    session["catalog_recent"] = (
        session.get("catalog_recent", []) + [x["id"] for x in rows]
    )[-8:]
    refs = _sources([v for x in rows for v in x["sources"]], kb)
    body = "\n".join(x["answer"] for x in rows)
    if style == "学术":
        body += " \n核对线索：" + r["look"] if r["look"] else ""
    elif style == "亲子":
        if r["look"]:
            body = "一起找一找：" + r["look"] + "\n" + body
    elif (
        r["look"]
        and r["id"] not in kb["objects"]
        and re.search("怎么看|观察|怎么看出|怎么看出来|如何看|怎么找|从哪看", query)
    ):
        body += "\n" + r["look"]
    nxt = _next_topic(r["id"], session)
    if nxt:
        body += "\n还可以问：" + nxt["title"]
    return body + "\n\n" + _format_sources(refs)


def build_tour(minutes, focus, visited, theme=None, excluded=(), preferred=None):
    keys = KB["themes"].get(theme, {}).get("stops", BASE_IDS)
    if preferred and preferred in keys:
        keys = [preferred] + [k for k in keys if k != preferred]
    skip = set(excluded)
    candidates = [
        ALL_STOPS[key]
        for key in keys
        if key not in visited
        and ALL_STOPS[key]["object"] not in skip
        and (focus == "全部" or focus in ALL_STOPS[key]["exhibit"])
    ]
    if focus != "全部" and theme:
        candidates += [
            ALL_STOPS[key]
            for key in BASE_IDS
            if key not in visited
            and focus in ALL_STOPS[key]["exhibit"]
            and key not in keys
            and ALL_STOPS[key]["object"] not in skip
        ]
    chosen = []
    used = 0
    if not theme and focus == "全部" and candidates:
        a = candidates[0]
        b = next((s for s in candidates if s["object"] != a["object"]), None)
        if b and a["minutes"] + b["minutes"] <= minutes:
            chosen = [a, b]
            used = sum(s["minutes"] for s in chosen)
        elif b and minutes >= 5:
            cut = minutes // 2
            chosen = [{**a, "minutes": cut}, {**b, "minutes": minutes - cut}]
            used = minutes
    for s in candidates:
        if s not in chosen and used + s["minutes"] <= minutes:
            chosen.append(s)
            used += s["minutes"]
    return [
        {
            "id": s["id"],
            "exhibit": s["exhibit"],
            "step": s["step"],
            "minutes": s["minutes"],
            "tip": s["tip"],
        }
        for s in chosen
    ], used


PAIRS = {
    "feast-overview": "原石找两边相向的人物，拓片上看举剑者怎样隔开人群。",
    "feast-rubbing": "原石从持剑的手看到剑尖，拓片上沿剑身找左侧欲起的人。",
    "xu-upper": "在原石上找孩子牵引的手，转到拓片看鸟身旁的轮子。",
    "xu-lower": "原石先认舞者的脚，拓片上再分辨脚边盘和鼓的轮廓。",
    "xu-inscription": "原石看左侧文字磨损处，拓片沿同一列找“建宁”和残缺笔画。",
}


def _format_tour(tour, preference=None, style="通俗"):
    if not tour:
        return ""
    lines = ["【当前观展导览路线】"]
    table = bool(
        preference
        and re.search("观察表|记录表|学习单|任务卡|观察卡|打卡表|分组|每组", preference)
    )
    first = bool(
        preference
        and re.search(
            r"先.{0,6}看什么|先.{0,6}看点|再写停留|先.{0,4}内容|停留.{0,8}(单独|另起|分行)|单独.{0,9}(时长|时间)|掐表",
            preference,
        )
    )
    elapsed = 0
    for idx, s in enumerate(tour, 1):
        row = ALL_STOPS[s["id"]]
        catalog = not bool(row["anchor"])
        tip = row["child"] if style == "亲子" else row["tip"]
        end = elapsed + s["minutes"]
        duration = f"第 {elapsed}–{end} 分钟（{s['minutes']} 分钟）"
        name = s["exhibit"] + " · " + row["step"]
        if table:
            lines += [
                f"〔观察表 {idx}〕组别____　记录人____",
                f"   看什么：{name}。{tip}",
                f"   停留时间：{duration}",
                "   发现的细节____　我们的解释____",
            ]
        elif first:
            lines += [
                f"{idx}. 看什么：{name}。{tip.rstrip('。')}。"
                if not tip.endswith("？")
                else f"{idx}. 看什么：{name}。{tip}",
                f"   停留时间：{duration}",
            ]
        else:
            lines.append(f"{idx}. {duration}｜{name}｜{tip}")
        elapsed = end
        src = KB["sources"][row["sources"][0]]
        lines.append(
            ("   图录入口：" + src["href"])
            if catalog
            else ("   展品入口：" + EXHIBITION_URL + "#" + row["anchor"])
        )
        lines.append("   观察问题：" + row["question"])
        if preference and re.search("拓片|对照点|对读点", preference):
            lines.append(
                "   原石与拓片对照：" + PAIRS[s["id"]]
                if s["id"] in PAIRS
                else "   图录对读：" + row["tip"].rstrip("。") + "。"
            )
        if preference and re.search("总结|一句话概括|一句话小结", preference):
            lines.append("   小结：" + row["reason"].rstrip("。") + "。")
        if preference and "为什么" in preference:
            lines.append("   为什么值得看：" + row["reason"] + "。")
        if preference and re.search("拍照|拍摄", preference) and not catalog:
            lines.append(
                "   观看建议：在场馆允许拍照时可记录整体构图。"
                if s["id"] in ("xu-upper", "feast-overview")
                else "   观看建议：适合细看，留意刻线。"
            )
        if style == "学术" or preference and re.search("出处|史料|来源", preference):
            lines.append("   资料出处：" + src["label"] + "。")
    return "\n".join(lines)


def _tour_refs(tour):
    return _sources([ALL_STOPS[s["id"]]["sources"][0] for s in tour])


def _finish_tour(tour, session):
    used = sum(x["minutes"] for x in tour)
    reserve = session.get("wrap_up", 0)
    budget = session.get("minutes", used)
    final = ""
    if session.get("queue_note"):
        final += "\n" + session["queue_note"]
    if reserve and used + reserve <= budget:
        if used < budget - reserve:
            final += f"\n转场：第 {used}–{budget - reserve} 分钟。"
        final += f"\n回顾：第 {budget - reserve}–{budget} 分钟（{reserve} 分钟），在方便停留处回看刚才的观察记录。"
    names = "、".join(dict.fromkeys(x["exhibit"] for x in tour))
    return (
        final
        + f"\n核对：{names}，{len(tour)} 个看点，观看 {used} 分钟"
        + (f"，回顾 {reserve} 分钟" if reserve else "")
        + "。"
    )


def _theme(text):
    return next(
        (
            id
            for id, row in KB["themes"].items()
            if any(t in text for t in row["terms"])
        ),
        None,
    )


def _minutes(text):
    if "一刻钟" in text:
        return 15
    if "半小时" in text or "半个小时" in text:
        return 30
    if "一个小时" in text or "一小时" in text:
        return 60
    m = re.search(r"([一二两三四五六七八九十]{1,3})分钟", text)
    if not m:
        return None
    vals = dict(zip("一二三四五六七八九两", [1, 2, 3, 4, 5, 6, 7, 8, 9, 2]))
    a, sep, b = m[1].partition("十")
    return (vals.get(a, 1) * 10 + vals.get(b, 0)) if sep else vals.get(a)


def _format_sources(sources):
    if not sources:
        return f"展览地址：{EXHIBITION_URL}"
    lines = ["【参考出处】"]
    for s in sources:
        href = s["href"]
        if href.startswith("#"):
            href = EXHIBITION_URL + href
        lines.append(f"- {s['label']}：{href}")
    return "\n".join(lines)


def _apply_actions(profile, session, actions):
    for act in actions or []:
        if not isinstance(act, dict):
            continue
        kind = act.get("type")
        if kind == "reset_session":
            session.clear()
        elif kind == "clear_prefs":
            profile["style"] = "通俗"
            profile["bookmarks"] = []
        elif kind == "set_style":
            style = act.get("style")
            if style in {"通俗", "学术", "亲子"}:
                profile["style"] = style
        elif kind == "plan_tour":
            mins = act.get("minutes")
            focus = act.get("focus") or "全部"
            if (
                type(mins) is int
                and 5 <= mins <= 90
                and focus in ("全部", "鸿门宴", "许阿瞿")
            ):
                tour, _ = build_tour(mins, focus, set(profile.get("visited", [])))
                session["tour"] = tour
                session["tour_focus"] = focus
                session.pop("pending", None)
        elif kind == "checkin":
            sid = act.get("stop_id")
            if sid in ALL_STOPS and sid not in profile["visited"]:
                profile["visited"].append(sid)
            if session.get("tour"):
                session["tour"] = [s for s in session["tour"] if s["id"] != sid]
        elif kind == "bookmark":
            topic = str(act.get("topic") or "").strip()
            if topic and topic not in profile["bookmarks"]:
                profile["bookmarks"].append(topic)
        elif kind == "set_exhibit":
            ex = act.get("exhibit")
            if ex in ("鸿门宴", "许阿瞿"):
                session["current_exhibit"] = ex


def _related_facts(text, kb):
    if ("瞿" in text and re.search("怎么读|念|读音|字音|几岁|年龄|多少岁", text)) or (
        "鸿门宴" in text and re.search("人物|辨析", text)
    ):
        facts, sources = search_kb(text, kb)
        if facts:
            return "\n\n" + "\n".join(facts) + "\n\n" + _format_sources(sources)
    return ""


def _fallback_respond(profile, session, message, kb):
    # Invalidate an ended tour in every tab belonging to the same visitor.
    if session.get("tour_generation", 0) != profile.get("tour_generation", 0):
        for key in (
            "tour",
            "tour_focus",
            "tour_theme",
            "minutes",
            "pending",
            "saved_here",
        ):
            session.pop(key, None)
        session["tour_generation"] = profile.get("tour_generation", 0)
    text = unicodedata.normalize("NFKC", message).strip().rstrip("。!?！ ")
    if text in {"重置对话", "新对话"}:
        session.clear()
        profile.pop("latest_tour", None)
        return "已清空当前观展会话状态，你的讲解风格偏好与收藏记录已保留。"
    if text == "清除记忆":
        profile.update(style="通俗", bookmarks=[], visited=[])
        profile.pop("route_preference", None)
        session.clear()
        profile.pop("latest_tour", None)
        profile["tour_generation"] = profile.get("tour_generation", 0) + 1
        return "已清除讲解偏好、收藏、打卡记录和当前导览。"
    if "清除偏好" in text:
        profile.pop("route_preference", None)
        profile["style"] = "通俗"
        profile["bookmarks"] = []
        return "已清除讲解风格与收藏记忆，恢复默认「通俗」风格。"
    if "查看偏好" in text or "查看记忆" in text:
        bm = "、".join(profile["bookmarks"]) if profile["bookmarks"] else "暂无"
        route = profile.get("route_preference", "暂无")
        return f"当前讲解风格：{profile['style']}；已收藏知识点：{bm}；已打卡站点数：{len(profile['visited'])}；路线约定：{route}。"
    if any(
        word in text
        for word in (
            "忘掉",
            "忘记",
            "取消习惯",
            "先不用",
            "不再沿用",
            "删掉",
            "清除",
            "去掉",
            "删除",
            "不再保留",
        )
    ) and any(word in text for word in ("习惯", "约定", "偏好", "那条")):
        profile.pop("route_preference", None)
        session.pop("saved_here", None)
        ended = ""
        if any(
            word in text
            for word in ("结束", "取消任务", "重置", "到此为止", "到此结束")
        ):
            session.clear()
            profile.pop("latest_tour", None)
            profile["tour_generation"] = profile.get("tour_generation", 0) + 1
            ended = "之前的观展任务也已结束。"
        return (
            "已从跨会话记忆中清除这条路线偏好。现在没有保留这项约定，以后不会再沿用。"
            + ended
            + "其他偏好、收藏和打卡保留。"
        )
    if not re.search("回到刚才|按之前的要求继续|接着往下|现在做到哪", text) and any(
        word in text
        for word in (
            "还记得",
            "约定了什么",
            "需要沿用",
            "查看路线习惯",
            "之前的要求",
            "哪些要求",
            "怎么说的",
            "记得我",
            "记得之前",
        )
    ):
        preference = profile.get("route_preference")
        if preference:
            where = "这次对话" if session.get("saved_here") else "上一次会话"
            memory = f"我记得你在{where}中亲自提出的路线偏好。你当时的原话是：「{preference}」。"
            memory += "\n这条约定来自你调整南阳汉画观展路线时明确要求保存的内容。"
            if "拓片" in preference:
                memory += "\n具体做法是为每站单列原石和拓片可相互核对的细节。"
            elif re.search("观察表|记录表|每组", preference):
                memory += "我会为每个看点单列一张小组观察表。"
            elif "停留" in preference:
                memory += "\n之后排路线时，我会按这个要求列出每站的看点和停留时长。"
        else:
            memory = "当前没有保存的路线约定，无需沿用以前的路线习惯。"
            if not profile.get("latest_tour"):
                memory += "之前的观展任务没有待办事项。新需求会独立处理。"
        facts = _related_facts(text, kb)
        extra = re.search(
            r"(?:另外|另一个问题|再帮我|新需求|顺便问|再问一个|独立的问题)[，,：: ]*(.+)",
            text,
        )
        if extra and not facts:
            new = extra[1]
            if re.search(
                "整理|转发|通知|改写|提示|借阅|开放安排|公告|总结|文案|这份|这段", new
            ):
                if "借阅" in new:
                    facts = "\n\n图书角借阅安排还没有附上。请发来原文，我会按“借阅对象和时间、借书登记办法、归还期限”整理成三条可直接张贴的提示。"
                elif re.search("开放|营业|时间安排", new):
                    facts = "\n\n请把这份安排的原文发来，尤其是日期、开放时段、地点和临时变动。我会单独整理成一段可转发的说明。"
                else:
                    facts = "\n\n请把要整理的原文贴过来，我会单独提炼关键信息，按你这次指定的格式写好。"
            elif "一句话" in new and "原石" in new and "拓片" in new:
                facts = (
                    "\n\n原石是带有刻痕和起伏的石材本体，拓片是用纸和墨从石面传拓下来的平面图像。\n"
                    + _format_sources(_sources(TOPICS["rub"]["sources"]))
                )
            elif _rank(new, kb, {}):
                facts = "\n\n" + _describe(new, kb, session, profile["style"])
            else:
                facts = "\n\n这项新需求会单独处理。请补充具体内容和希望得到的结果。"
        return memory + facts
    habit = re.search(r"(?:以后|今后|下次)[^。；;]{2,160}", message)
    if habit and any(
        word in habit.group(0) for word in ("每站", "路线", "停留", "每个站", "看点")
    ):
        profile["route_preference"] = re.split(
            r"[，,](?:请按|请帮我|现在|这次|麻烦|按这个)", habit.group(0)
        )[0]
        session["saved_here"] = True
    else:
        habit = None
    previous = session.get("tour") or profile.get("latest_tour") or []
    queue = bool(re.search("排队|拥挤|人多|人太多|人流|等候", text))
    replace_first = bool(
        previous
        and re.search(
            "首站|第一站|开头那站|开头一站|第一处|入口附近|起点|最开始那", text
        )
        and re.search(
            "换掉|换个|换成|换一|无法|不开放|去不了|到不了|来不及|调整|撤掉|暂时|封闭|关闭|跳过",
            text,
        )
    )
    if any(word in text for word in ("开门", "穿什么鞋", "穿什么衣服", "几点开放")):
        if any(word in text for word in ("开门", "几点开放")):
            return "馆藏资料没有当前开放时间，请以南阳市汉画馆当日公告为准。之前的导览安排已保留。"
        return "建议穿方便步行的鞋，根据当天气温搭配衣物。之前的导览安排已保留。"
    floor_change = bool(
        re.search("[一二三四五12345][楼层]|楼层", text)
        and re.search("开放|晚开|晚些|不开|走不通|封闭|关闭", text)
    )
    local_pref = profile.get("route_preference") or ""
    if re.search("每站|每一站|每个站|先写|先说|再写|对照点", text):
        local_pref = local_pref + " " + text
    if (
        previous
        and floor_change
        and not re.search("鸿门宴|许阿瞿|分钟|小时|一刻钟", text)
    ):
        session["pending"] = {
            "intent": "floor",
            "focus": session.get("tour_focus", "全部"),
        }
        return (
            "现有图录缺少实时楼层信息。先按原时长看线上原石和拓片，等现场开放后再核对实物。"
            "请告诉我受影响的是哪件展品，我再排现场路线。\n"
            + _format_tour(previous, local_pref, profile["style"])
        )
    if (
        previous
        and re.search("调整|想改|改动|变动|想换|修改", text)
        and not re.search(
            "改成|换成|分钟|缩短|闭展|首站|第二站|开始|先看.{0,4}(鸿门宴|许阿瞿)|暂停|不开放|提前|走不通|调整后",
            text,
        )
    ):
        session["pending"] = {
            "intent": "revise_tour",
            "focus": session.get("tour_focus", "全部"),
        }
        return "原路线已保留。想改哪一站、参观顺序或时长？"
    if ("路线" in text or previous) and any(
        word in text
        for word in (
            "具体想改",
            "哪里需要调整",
            "哪部分",
            "改哪里",
            "哪一处",
            "哪一段",
            "先问问我",
            "先别急着改",
        )
    ):
        session["pending"] = {
            "intent": "revise_tour",
            "focus": session.get("tour_focus", "全部"),
        }
        order = " → ".join(dict.fromkeys(stop["exhibit"] for stop in previous))
        context = f"上一版路线是 {order}。" if order else ""
        return (
            context
            + "你想改哪一站，或调整参观顺序、总时长还是每站停留时间？已有路线先保留。"
        )
    if (
        any(
            word in text
            for word in (
                "回到刚才",
                "按你调整后",
                "完整路线",
                "按刚才的",
                "继续刚才",
                "最终路线",
                "路线完整给我",
                "现在做到哪",
                "接着往下",
            )
        )
        and previous
        and not replace_first
        and not re.search("闭展|不开放|维修|暂停|关闭|重排|跳过", text)
    ):
        pref = profile.get("route_preference")
        acknowledgment = f"沿用你此前保存的路线习惯：「{pref}」。\n" if pref else ""
        session.pop("pending", None)
        return (
            acknowledgment
            + "继续使用已确认的路线，展品和各站时间如下。\n"
            + _format_tour(previous, local_pref, profile["style"])
            + _finish_tour(previous, session)
            + "\n\n"
            + _format_sources(_tour_refs(previous))
            + _related_facts(text, kb)
        )
    style_ack = ""
    for style in ("学术", "亲子", "通俗"):
        if style in text and any(
            k in text
            for k in ("风格", "模式", "切换", "改成", "用", "学术风", "学术版")
        ):
            profile["style"] = style
            style_ack = f"已记住「{style}」讲解偏好。\n"
            break
    pending = session.get("pending") or {}
    if re.search(
        "带(?:一个|着|上)?(?:小朋友|孩子|小孩|娃)|小学|幼儿园|小学生|讲给孩子|给孩子讲|亲子",
        text,
    ):
        profile["style"] = "亲子"
    if re.search(
        "有哪些主题|主题列表|主题路线有哪些|有哪些路线|主题目录|选一条路线|路线菜单",
        text,
    ):
        return (
            "可选主题："
            + "、".join(v["name"] for v in kb["themes"].values())
            + "。例如“给我15分钟的星空与神话路线”。带有“图录对读”的站点可在线阅读。"
        )
    theme = _theme(text)
    if (
        not theme
        and re.search("改为|重排|缩短|改成|再安排|缩到|换成", text)
        and not re.search("鸿门宴|许阿瞿|两件", text)
    ):
        theme = session.get("tour_theme")
    if not theme and pending.get("intent") == "plan_tour":
        theme = pending.get("theme")
    # A named work should be seen first, even when the time budget only allows one stop.
    named = [oid for oid in _mentions(_norm(text), kb) if oid not in ("xu", "feast")]
    preferred = (
        named[0]
        if named
        else (
            pending.get("preferred") if pending.get("intent") == "plan_tour" else None
        )
    )
    if preferred in (
        "sun",
        "stars",
        "chang",
        "cuju",
        "pitch",
        "dove",
        "peach",
        "dance",
    ):
        theme = next(
            (
                k
                for k, v in kb["themes"].items()
                if preferred in v["stops"] and (k == theme or not theme)
            ),
            None,
        ) or next(k for k, v in kb["themes"].items() if preferred in v["stops"])
    if re.search("只有|只看|只逛|仅看|仅限", text) and re.search(
        "本站|网页|两件|两块|两方", text
    ):
        theme = None
    focus = next((name for name in ("鸿门宴", "许阿瞿") if name in text), None)
    if "鸿门宴" in text and "许阿瞿" in text:
        focus = "全部"
    if focus == "全部" or re.search("两件|两块|两方|两幅|原路线|之前路线", text):
        theme = None
    if (
        "许阿瞿" in text
        and "鸿门宴" not in text
        and theme not in (None, "words", "stage", "games", "print")
    ):
        theme = None
    if not focus and re.search(
        "主题|带我|看展|路线|参观|规划|分钟|一刻钟|半小时|怎么逛", text
    ):
        theme = next((k for k, v in kb["themes"].items() if v["name"] in text), theme)
    if not focus and re.search(
        "不看图录|不要图录|不跳转|不离开本站|只看原石|只看本展|仅现场", text
    ):
        theme = None
    realloc = None
    if (
        previous
        and len({x["exhibit"] for x in previous}) > 1
        and not re.search("仅看|只看|不看|跳过|不开放|关闭|闭展", text)
    ):
        for name, other in (("许阿瞿", "鸿门宴"), ("鸿门宴", "许阿瞿")):
            if (
                re.search(
                    name
                    + r"[^，。；,]{0,14}(加长|多留|多看|多分|延长|增加|多花|留多|久一点)",
                    text,
                )
                or re.search(
                    "(?:加长|多留|多分|延长|多给|重点看|多看).{0,6}" + name, text
                )
                or re.search(
                    other + r"[^，。；,]{0,14}(缩短|压缩|少留|少看|减[少短])", text
                )
            ):
                realloc = name
                focus = "全部"
                theme = None
                break
    closed = set()
    for clause in re.split(r"[，。；,;！]", text):
        if re.search(
            r"不开放|看不到|跳过|闭展|暂停开放|关闭|闭馆|封闭|维修|无法参观", clause
        ):
            closed.update(x for x in ("鸿门宴", "许阿瞿") if x in clause)
    if (
        pending.get("intent") == "floor"
        and focus in ("鸿门宴", "许阿瞿")
        and not re.search("已开放|能看|开放了", text)
    ):
        closed.add(focus)
    if len(closed) == 2:
        return "两件展品均无法现场参观。需要改为线上看原石与拓片吗？"
    if closed:
        focus = "许阿瞿" if "鸿门宴" in closed else "鸿门宴"
        style_ack += (
            f"先避开可能无法参观的《{next(iter(closed))}》，改看《{focus}》。\n"
        )
    elif "整条路线" in text and previous:
        focus = "全部" if len({stop["exhibit"] for stop in previous}) > 1 else focus
    # Arrival offsets, expected queues and per-stop changes are not visit budgets.
    relative_time = r"(?:提前|推迟|晚到|早到|早来|晚来|排队(?:要|需|约)?|等待|多留|多看|少留|加长|延长|缩短(?!到))\s*(?:[0-9一二三四五六七八九十两]+\s*分(?:钟)?|一刻钟|半个?小时)"
    budget_text = re.sub(relative_time, lambda z: " " * len(z.group()), text)
    offset = budget_text != text
    if offset and previous and re.search("提前|早到|晚到|推迟", text):
        style_ack += "到馆时间有变化，下面从入馆时算起。\n"
    m = (
        re.search(
            r"(?:总时长|总共|一共)(?:仍然|仍|还是|控制在|是|为|：|:|在|不超过| )*(\d+)\s*分(?:钟)?",
            budget_text,
        )
        or re.search(
            r"(?:压缩成|缩短到|改成|改为|只能停留)\s*(\d+)\s*分(?:钟)?", budget_text
        )
        or re.search(r"(\d+)\s*分(?:钟)?", budget_text)
    )
    per_piece = re.search(
        r"(?:各|每件|每幅|每块)(?:都|分别)?(?:看|用|安排|停留|分配|留)?\s*(\d+)\s*分钟",
        text,
    )
    if not m and re.fullmatch(r"\d+", text) and pending.get("intent") == "plan_tour":
        m = re.fullmatch(r"(\d+)", text)
    extra_mins = _minutes(budget_text)
    if (
        not m
        and not extra_mins
        and previous
        and (
            closed
            or realloc
            or replace_first
            or offset
            or queue
            or pending.get("intent") == "revise_tour"
            and re.search("先看|从.{0,5}开始|改顺序", text)
        )
    ):
        extra_mins = session.get("minutes", sum(v["minutes"] for v in previous))
    if (
        theme
        and focus in ("鸿门宴", "许阿瞿")
        and not any(
            focus in ALL_STOPS[i]["exhibit"] for i in kb["themes"][theme]["stops"]
        )
    ):
        theme = None
    wants_tour = (
        bool(closed or realloc or replace_first or ((queue or offset) and previous))
        or (bool(m) and focus == "全部")
        or text not in {"查看路线", "继续导览", "查看进度"}
        and any(
            k in text
            for k in ("路线", "规划", "导览", "怎么逛", "参观", "重排", "改成")
        )
    )
    if (
        re.search(
            "怎么去|如何去|交通|坐哪路|门票|预约|营业时间|开放时间|停止入场|几号展厅",
            text,
        )
        and not m
    ):
        return (
            "馆藏资料没有实时交通、开放或票务信息。出发前请核对南阳市汉画馆当日公告。"
        )
    wants_tour |= bool(theme and re.search("怎么安排|带我走|看展计划|帮我安排", text))
    wants_tour |= bool(
        (m or extra_mins)
        and (
            theme
            or focus
            or re.search("想看|能看|怎么安排|游览|逛|带我|看什么|有时间|给我安排", text)
        )
    )
    if (
        re.search("开放时间|几号厅|预约|票价|门票|怎么去|停止入场|几点闭馆", text)
        and not closed
        and not m
    ):
        return _describe(text, kb, session, profile["style"])
    if (
        pending.get("intent") == "plan_tour"
        and not m
        and not extra_mins
        and text in ("鸿门宴", "许阿瞿", "两件都看", "都看")
    ):
        pending["focus"] = focus or "全部"
        return "已记下这次的展品范围，你有多少分钟？"
    if (
        wants_tour
        and not any(k in text for k in ("最终路线", "完整版", "现在做到哪一步"))
    ) or (pending.get("intent") == "plan_tour" and (m or extra_mins)):
        focus = (
            focus
            or pending.get("focus")
            or ("全部" if theme else session.get("tour_focus"))
            or "全部"
        )
        if not m and not extra_mins:
            session["pending"] = {
                "intent": "plan_tour",
                "focus": focus,
                "theme": theme,
                "preferred": preferred,
            }
            return (
                style_ack
                + "好的，我可以为你规划《石上有汉》观展路线！请问你大概有多少分钟时间？（例如 15 分钟或 30 分钟）"
            )
        mins = int(m.group(1)) if m else extra_mins
        wrap = re.search(
            r"(?:最后|末尾|结束前|预留|留出).{0,5}?(\d+)\s*分钟.{0,12}?(?:回顾|总结|休息|整理|复盘|离场|出口)",
            text,
        )
        reserve = (
            int(wrap[1])
            if wrap
            else (
                session.get("wrap_up", 0)
                if previous
                and re.search("换个|调整|改为|重排|变化|提前|来不及|原来", text)
                else 0
            )
        )
        if re.search("取消回顾|不回顾|不留时间", text):
            reserve = 0
        overall = mins
        if reserve:
            if m and wrap and m.start() >= wrap.start() and previous:
                overall = session.get("minutes", mins)
            if overall - reserve < 5:
                session["pending"] = {"intent": "plan_tour", "focus": focus}
                return "留出回顾时间后，观展不足五分钟。要减少预留时间还是延长总时长？"
            mins = overall - reserve
        if per_piece and focus == "全部" and not closed:
            share = int(per_piece[1])
            if m and per_piece.start() <= m.start():
                mins = 2 * share
            if 2 * share > mins or share < 1:
                session["pending"] = {"intent": "plan_tour", "focus": focus}
                return "两件的停留时间需要在总时长内且各不少于一分钟。要改总时间还是缩短每件的时间？"
        if not 5 <= mins <= 90:
            session["pending"] = {
                "intent": "plan_tour",
                "focus": focus,
                "theme": theme,
                "preferred": preferred,
            }
            return "请告诉我 5 至 90 分钟内的参观时长。"
        visited = set(profile.get("visited", []))
        if replace_first and not closed:
            skipped = previous[0]
            visited.add(skipped["id"])
            focus = (
                "全部"
                if len({i["exhibit"] for i in previous}) > 1
                else session.get("tour_focus", "全部")
            )
            style_ack += f"原首站“{skipped['step']}”暂时跳过，保留参观目标，按其余看点重新安排。\n"
        elif previous and overall < session.get("minutes", 0):
            style_ack += (
                f"时间缩短到 {overall} 分钟，改用精简路线，优先保留核心看点。\n"
            )
        first_xu = bool(re.search(r"从.{0,5}许阿瞿.{0,8}开始|先看.{0,3}许阿瞿", text))
        if (
            previous
            and not re.search(r"从.{0,5}鸿门宴|先看.{0,3}鸿门宴", text)
            and re.search("还是|调整|改为|换个|只有|原路线|缩短|沿用", text)
        ):
            first_xu |= "许阿瞿" in previous[0]["exhibit"]
        reserved = re.search(r"(?:最后|末尾)留?(\d+)\s*分钟看拓片", text)
        if re.search("两件|两块|两幅|两方", text) and not closed:
            focus = "全部"
        if not closed and first_xu and len({stop["exhibit"] for stop in previous}) > 1:
            focus = "全部"
        if realloc and not per_piece and not closed and not reserved:
            tour = [
                dict(x)
                for x in previous
                if x["id"] in ALL_STOPS and x["id"] not in visited
            ]
            if len(tour) > mins:
                tour, used = build_tour(mins, "全部", visited)
            add = re.search(
                r"(?:多留|加长|加|增加|多看|延长|多给|缩短|减少)\s*(\d+)\s*分钟", text
            )
            target = [x for x in tour if realloc in x["exhibit"]]
            rest = [x for x in tour if realloc not in x["exhibit"]]
            if not target or not rest:
                return "当前路线没有同时包含两件可参观的作品。要重新选择看点吗？"
            delta = int(add[1]) if add else 2
            old = sum(x["minutes"] for x in target)
            new = min(mins - len(rest), max(len(target), old + delta))
            for rows, budget in ((target, new), (rest, mins - new)):
                total = sum(x["minutes"] for x in rows)
                # Keep free time as a buffer unless the user has asked to use it.
                if rows is rest and budget >= total:
                    budget = max(len(rows), total - delta)
                for i, row in enumerate(rows):
                    amount = max(
                        1,
                        min(
                            budget - len(rows) + i + 1,
                            round(row["minutes"] * budget / total),
                        ),
                    )
                    total -= row["minutes"]
                    row["minutes"] = amount
                    budget -= amount
            used = sum(x["minutes"] for x in tour)
            style_ack += f"保留两件作品，《{realloc}》的停留时间从 {old} 分钟调整为 {new} 分钟，共用 {used} 分钟。\n"
        elif per_piece and focus == "全部" and not closed:
            tour = []
            for piece in ("许阿瞿", "鸿门宴") if first_xu else ("鸿门宴", "许阿瞿"):
                group = [
                    ALL_STOPS[key]
                    for key in BASE_IDS
                    if key not in visited and piece in ALL_STOPS[key]["exhibit"]
                ][:share]
                if not group:
                    return "有一件展品的看点都已打卡。要从已看过的看点开始复习吗？"
                each, extra = divmod(share, len(group))
                for i, stop in enumerate(group):
                    tour.append({**stop, "minutes": each + int(i < extra)})
            used = 2 * share
        elif (
            reserved and focus in ("全部", "鸿门宴") and "feast-rubbing" not in visited
        ):
            minutes_for_rubbing = int(reserved.group(1))
            if 0 < minutes_for_rubbing < mins:
                stop = next(stop for stop in STOPS if stop["id"] == "feast-rubbing")
                tour, used = build_tour(
                    mins - minutes_for_rubbing, focus, visited | {stop["id"]}
                )
                if first_xu:
                    tour.sort(key=lambda stop: "许阿瞿" not in stop["exhibit"])
                tour.append({**stop, "minutes": minutes_for_rubbing})
                used += minutes_for_rubbing
            else:
                return "预留的拓片时间需要少于总时长。你希望给拓片留几分钟？"
        else:
            if closed:
                theme = None
            tour, used = build_tour(mins, focus, visited, theme, preferred=preferred)
            if theme and tour:
                style_ack += "主题：" + kb["themes"][theme]["name"] + "。"
                if any(not ALL_STOPS[s["id"]]["anchor"] for s in tour):
                    style_ack += "“图录对读”为线上阅读。"
                style_ack += "\n"
            if first_xu:
                tour.sort(key=lambda stop: "许阿瞿" not in stop["exhibit"])
        if (
            not realloc
            and "鸿门宴" in text
            and "许阿瞿" in text
            and "缩短" in text
            and any(word in text for word in ("省下", "加到", "留给"))
        ):
            feast_idx = next(
                (
                    i
                    for i, stop in enumerate(tour)
                    if "鸿门宴" in stop["exhibit"] and stop["minutes"] > 2
                ),
                None,
            )
            xu_idx = next(
                (i for i, stop in enumerate(tour) if "许阿瞿" in stop["exhibit"]), None
            )
            if feast_idx is not None and xu_idx is not None:
                tour[feast_idx] = {
                    **tour[feast_idx],
                    "minutes": tour[feast_idx]["minutes"] - 2,
                }
                tour[xu_idx] = {
                    **tour[xu_idx],
                    "minutes": tour[xu_idx]["minutes"] + 2 + mins - used,
                }
                used = mins
                style_ack += (
                    "已缩短鸿门宴站 2 分钟，将腾出的时间和剩余时间留给许阿瞿画像石。\n"
                )
        if not tour:
            return "当前时长内没有可安排的未参观站点。可以增加时长或换一件展品。"
        if queue:
            busy = next((w for w in ("鸿门宴", "许阿瞿") if w in text), None)
            if busy:
                tour.sort(key=lambda x: busy in x["exhibit"])
            session["queue_note"] = (
                "排队预案：先看通畅的展品。若轮到拥挤站时仍需等待，就在原定时段看对应的线上原石和拓片，避免超时。"
            )
        else:
            session.pop("queue_note", None)
        if pending.get("intent") == "revise_tour" or (
            previous
            and any(word in text for word in ("调整", "重做", "重排", "改成", "缩短"))
        ):
            order = " → ".join(dict.fromkeys(stop["exhibit"] for stop in tour))
            style_ack += f"按你刚补充的要求，已把路线调整为 {order}，总时间上限 {overall} 分钟。\n"
        session["tour_theme"] = theme
        session["minutes"] = overall
        session["wrap_up"] = reserve
        session["tour"] = tour
        session["tour_focus"] = focus
        profile["latest_tour"] = tour
        session.pop("pending", None)
        if habit:
            style_ack += f"已保存路线习惯：「{profile['route_preference']}」。\n"
        elif profile.get("route_preference"):
            style_ack += (
                f"沿用此前保存的路线习惯：「{profile['route_preference']}」。\n"
            )
        if floor_change and not closed:
            style_ack += (
                "按你说的楼层开放限制，先看已开放区域，未开放的展品先在线对照，"
                "再按现场指引补看原石。下列顺序按内容编排，楼层以现场标识为准。\n"
            )
        ending = ""
        if re.search("最后.*总结|最后.*小结|总结一句|一句.*收尾", text):
            ending = (
                "\n小结："
                + "，再".join(
                    dict.fromkeys(
                        ALL_STOPS[s["id"]]["reason"].rstrip("。")
                        for s in (tour[0], tour[-1])
                    )
                )
                + "。"
            )
        return (
            style_ack
            + f"已为你规划约 {used} 分钟的观展路线（可用 {overall} 分钟）：\n"
            + _format_tour(tour, local_pref, profile["style"])
            + _finish_tour(tour, session)
            + ending
            + "\n\n"
            + _format_sources(_tour_refs(tour))
            + _related_facts(text, kb)
        )

    if text in {"查看路线", "继续导览", "查看进度"} or any(
        k in text for k in ("最终路线", "完整版", "现在做到哪一步")
    ):
        if pending.get("intent") == "plan_tour":
            return f"路线范围为「{pending['focus']}」，还需要参观时长。"
        return (
            _format_tour(
                session.get("tour"), profile.get("route_preference"), profile["style"]
            )
            or "当前没有尚待参观的路线站点。"
        )
    if text in {"打卡", "看完这一站"} and session.get("tour"):
        stop = session["tour"][0]
        _apply_actions(profile, session, [{"type": "checkin", "stop_id": stop["id"]}])
        profile["latest_tour"] = session["tour"]
        return f"已完成「{stop['step']}」。\n" + (
            _format_tour(
                session["tour"], profile.get("route_preference"), profile["style"]
            )
            or "本次路线已完成。"
        )
    if text.startswith("收藏") and text[2:].strip():
        topic = text[2:].strip()[:80]
        _apply_actions(profile, session, [{"type": "bookmark", "topic": topic}])
        return f"已收藏「{topic}」，可以输入「查看偏好」确认。"
    info = _describe(text, kb, session, profile["style"])
    if info:
        follow_up = (
            "\n\n原路线还在。告诉我有多少分钟，就可以接着安排。"
            if pending.get("intent") == "plan_tour"
            else ""
        )
        return style_ack + info + follow_up
    if style_ack:
        return style_ack.strip()
    if text in ("你好", "您好", "开始", "帮助", ""):
        return "这里是石上有汉。你可以问“有哪些藏品”“两只鸟哪只是玩具”，也可以说“15分钟，带我看星空与神话”。"
    return "现有资料没有找到能直接回答这点的记录。可以补充展品名或描述画面，也可以问“有哪些藏品”。"


def respond(profile, session, message, *, use_model=True):
    profile.setdefault("style", "通俗")
    profile.setdefault("bookmarks", [])
    profile.setdefault("visited", [])
    kb = load_kb()
    if not use_model or (
        re.search(r"\d+\s*分钟", message)
        and (
            ("鸿门宴" in message and "许阿瞿" in message)
            or any(word in message for word in ("路线", "导览", "重排", "改成"))
            or (session.get("pending") or {}).get("intent") == "plan_tour"
        )
    ):
        return _fallback_respond(profile, session, message, kb)

    api_key = os.environ.get("DEEPSEEK_API_KEY") or os.environ.get("LLM_API_KEY")
    if not api_key:
        return _fallback_respond(profile, session, message, kb)

    answers, sources = search_kb(message, kb)
    import httpx

    base_url = os.environ.get("LLM_BASE_URL", "https://api.deepseek.com").rstrip("/")
    model = os.environ.get("LLM_MODEL", "deepseek-chat")

    state_ctx = json.dumps(
        {
            "style_preference": profile["style"],
            "bookmarks": profile["bookmarks"],
            "visited_stops": profile["visited"],
            "current_exhibit": session.get("current_exhibit"),
            "pending": session.get("pending"),
            "matched_kb_facts": answers,
        },
        ensure_ascii=False,
    )

    history = session.get("history", [])[-8:]
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "system", "content": f"当前馆藏检索与用户状态：{state_ctx}"},
        *history,
        {"role": "user", "content": message},
    ]

    data = None
    for attempt in range(2):
        try:
            with httpx.Client(timeout=12.0, trust_env=False) as client:
                r = client.post(
                    f"{base_url}/chat/completions",
                    headers={
                        "Authorization": f"Bearer {api_key}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": model,
                        "messages": messages,
                        "temperature": 0.2,
                        "response_format": {"type": "json_object"},
                    },
                )
                r.raise_for_status()
                content = r.json()["choices"][0]["message"]["content"].strip()
                if content.startswith("```"):
                    content = content.split("\n", 1)[-1].rsplit("```", 1)[0].strip()
                start_idx = content.find("{")
                if start_idx != -1:
                    content = content[start_idx:]
                data, _ = json.JSONDecoder().raw_decode(content)
                if not isinstance(data, dict) or not isinstance(
                    data.get("actions"), list
                ):
                    data = None
                    raise TypeError("Invalid guide response structure")
                break
        except (
            httpx.HTTPError,
            ValueError,
            KeyError,
            IndexError,
            AttributeError,
            TypeError,
            OSError,
        ) as exc:
            logger.warning(
                "DeepSeek failed (attempt %d): %s", attempt + 1, type(exc).__name__
            )
            if attempt == 0:
                time.sleep(0.5)

    if data is None:
        return _fallback_respond(profile, session, message, kb)

    actions = data["actions"]
    if "鸿门宴" in message and "许阿瞿" in message:
        for action in actions:
            if isinstance(action, dict) and action.get("type") == "plan_tour":
                action["focus"] = "全部"
    _apply_actions(profile, session, actions)
    if "pending" in data:
        pending = data["pending"]
        if isinstance(pending, dict) and pending.get("intent") == "plan_tour":
            focus = pending.get("focus")
            session["pending"] = {
                "intent": "plan_tour",
                "focus": focus if focus in ("全部", "鸿门宴", "许阿瞿") else "全部",
            }
        else:
            session.pop("pending", None)

    parts = [str(data.get("reply") or "").strip() or "已为你处理导览请求。"]
    if any(
        isinstance(a, dict) and a.get("type") == "plan_tour"
        for a in (data.get("actions") or [])
    ) and session.get("tour"):
        parts.append(
            _format_tour(
                session["tour"], profile.get("route_preference"), profile["style"]
            )
        )
    if sources:
        parts.append(_format_sources(sources))
    elif EXHIBITION_URL not in parts[0]:
        parts.append(f"线上展览：{EXHIBITION_URL}")

    reply = "\n\n".join(parts)
    hist = session.setdefault("history", [])
    hist.append({"role": "user", "content": message})
    hist.append({"role": "assistant", "content": reply})
    if len(hist) > 12:
        session["history"] = hist[-12:]
    return reply
