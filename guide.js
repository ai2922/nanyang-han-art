export function lookup(question, guide) {
  let input = question.normalize('NFKC').toLowerCase().replace(/\s/g, '');
  if ((input.includes('鸿门宴') && input.includes('许阿瞿')) || /这两件|两块汉画|两件展品/.test(input)) input = '两件藏品';
  const ranked = guide.entries.map(entry => ({
    entry,
    score: entry.terms.filter(term => input.includes(term)).reduce((sum, term) => sum + term.length ** 2, 0)
  })).filter(item => item.score > 0).sort((a,b) => b.score-a.score);
  if (ranked.length === 0) return {
    answer: '资料里暂时没有找到对应内容。可以试着问两件藏品的人物、拓片、铭文或年代。',
    sources: [], mode:'catalog'
  };
  const matches = ranked.slice(0, input.includes('和') || input.includes('与') || input.includes('区别') ? 2 : 1).map(x => x.entry);
  return {
    answer: matches.map(item => item.answer).join('\n'),
    sources: [...new Set(matches.flatMap(item => item.sources))].map(id => guide.sources[id]),
    mode:'catalog'
  };
}
