import type { UnifiedDocument } from '@solutiondesign/shared';

const FORBIDDEN_ZH = [
  '总之', '总的来说', '总而言之', '综上所述',
  '助力', '赋能', '打造', '全方位', '一站式', '保驾护航',
  '强强联合', '深度融合', '全新升级',
  '颠覆性', '革命性', '划时代', '前所未有',
  '业内领先', '行业领先', '国内领先', '国际领先',
  '引领', '标杆', '典范', '最佳实践',
  '完美', '极致', '卓越', '顶级',
  '我们坚信', '我们相信', '毋庸置疑',
  '众所周知', '显而易见', '值得一提的是',
];

const FORBIDDEN_EN = [
  'revolutionary', 'game-changing', 'cutting-edge',
  'next-generation', 'state-of-the-art', 'world-class',
  'best-in-class', 'industry-leading', 'groundbreaking',
  'paradigm-shift', 'disruptive', 'unprecedented',
  'holistic', 'synergistic', 'robust',
  'seamless', 'frictionless', 'foolproof',
  'leverage', 'utilize', 'optimize',
  'incredible', 'amazing', 'outstanding',
];

const REPLACEMENTS_ZH: Record<string, string> = {
  'AI 分析': '经分析',
  'AI 生成': '生成',
  'AI 驱动': '基于数据',
  'AI 能力': '处理能力',
  '智能化': '自动化',
  '智能的': '自动的',
  '我们的方案': '本方案',
  '我们的产品': '本产品',
  '我们提供': '提供',
  '您可以': '可',
  '您可以通过': '通过',
  '请点击': '点击',
};

const REPLACEMENTS_EN: Record<string, string> = {
  'our solution': 'the solution',
  'we provide': 'the solution provides',
  'you can': 'one can',
  'click here': 'click',
};

function humanizeText(text: string, language: string): string {
  if (!text) return text;
  let result = text;
  const forbidden = language === 'en' ? FORBIDDEN_EN : FORBIDDEN_ZH;
  const replacements = language === 'en' ? REPLACEMENTS_EN : REPLACEMENTS_ZH;

  for (const phrase of forbidden) {
    result = result.replace(new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '');
  }
  for (const [from, to] of Object.entries(replacements)) {
    result = result.replace(new RegExp(from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), to);
  }

  return result.replace(/\s{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

export function humanizeContent(doc: any, language = 'zh'): any {
  const result = JSON.parse(JSON.stringify(doc));

  function walk(nodes: any[]) {
    for (const node of nodes) {
      if (node.title) node.title = humanizeText(node.title, language);
      if (node.contentBlocks) {
        for (const block of node.contentBlocks) {
          if ('text' in block && block.text) block.text = humanizeText(block.text, language);
          if (block.items) block.items = block.items.map((t: string) => humanizeText(t, language));
          if (block.headers) block.headers = block.headers.map((h: string) => humanizeText(h, language));
        }
      }
      if (node.children?.length) walk(node.children);
    }
  }

  if (result.structure) walk(result.structure);
  if (result.meta?.title) result.meta.title = humanizeText(result.meta.title, language);

  return result;
}

export function humanizePreview(doc: any, language = 'zh'): { original: any; humanized: any; changes: { field: string; before: string; after: string }[] } {
  const changes: { field: string; before: string; after: string }[] = [];
  const original = JSON.parse(JSON.stringify(doc));
  const humanized = JSON.parse(JSON.stringify(doc));

  const collect = (field: string, before: string, after: string) => {
    if (before !== after) changes.push({ field, before, after });
  };

  function walk(origNodes: any[], humanNodes: any[], parentPath: string) {
    for (let i = 0; i < origNodes.length; i++) {
      const path = `${parentPath}/${origNodes[i]?.title || i}`;
      if (origNodes[i]?.title) {
        const h = humanizeText(origNodes[i].title, language);
        humanNodes[i].title = h;
        collect(`title[${path}]`, origNodes[i].title, h);
      }
      if (origNodes[i]?.contentBlocks) {
        for (let j = 0; j < origNodes[i].contentBlocks.length; j++) {
          const block = origNodes[i].contentBlocks[j];
          const hBlock = humanNodes[i].contentBlocks[j];
          if (block.text) {
            const h = humanizeText(block.text, language);
            hBlock.text = h;
            collect(`text[${path}#${j}]`, block.text, h);
          }
          if (block.items) {
            hBlock.items = block.items.map((t: string) => {
              const h = humanizeText(t, language);
              collect(`items[${path}#${j}]`, t, h);
              return h;
            });
          }
        }
      }
      if (origNodes[i]?.children?.length) walk(origNodes[i].children, humanNodes[i].children, path);
    }
  }

  if (original.structure) walk(original.structure, humanized.structure, '');
  if (original.meta?.title) {
    const h = humanizeText(original.meta.title, language);
    humanized.meta.title = h;
    collect('meta.title', original.meta.title, h);
  }

  return { original, humanized, changes };
}
