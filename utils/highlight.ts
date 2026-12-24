import type { Element, ElementContent, Root } from 'hast';

/** 搜尋關鍵字的底色 */
export const HIGHLIGHT_CLASS = 'bg-amber-500/40 rounded-sm';

/** 把文字切成符合／不符合的片段；比對規則與 matchesSearch 一致（去頭尾空白、不分大小寫） */
export function splitByQuery(text: string, query: string): { text: string; match: boolean }[] {
  const q = query.trim().toLowerCase();
  if (!q) return [{ text, match: false }];
  const lower = text.toLowerCase();
  const parts: { text: string; match: boolean }[] = [];
  let from = 0;
  for (let at = lower.indexOf(q); at >= 0; at = lower.indexOf(q, from)) {
    if (at > from) parts.push({ text: text.slice(from, at), match: false });
    parts.push({ text: text.slice(at, at + q.length), match: true });
    from = at + q.length;
  }
  if (from < text.length) parts.push({ text: text.slice(from), match: false });
  return parts;
}

/** 給 react-markdown 的 rehype plugin：把符合的文字包成 <mark>（跨格式邊界的關鍵字不標） */
export const rehypeHighlight = (query: string) => () => (tree: Root) => {
  const wrap = (value: string): ElementContent[] =>
    splitByQuery(value, query).map(({ text, match }) =>
      match
        ? {
            type: 'element',
            tagName: 'mark',
            properties: { className: [...HIGHLIGHT_CLASS.split(' '), 'text-inherit'] },
            children: [{ type: 'text', value: text }],
          }
        : { type: 'text', value: text }
    );
  const walk = (node: Root | Element) => {
    node.children = (node.children as ElementContent[]).flatMap((child) => {
      if (child.type === 'text') return wrap(child.value);
      if (child.type === 'element') walk(child);
      return [child];
    });
  };
  walk(tree);
};
