/**
 * 본문 표기 해석기.
 *  [[문서ID|표시 글자]]  → 내부 링크
 *  @handle              → SNS 계정
 *  #태그                 → 태그 검색
 */

export type RichToken =
  | { type: 'text'; text: string }
  | { type: 'link'; target: string; label: string }
  | { type: 'mention'; handle: string }
  | { type: 'tag'; tag: string };

const TOKEN_RE = /\[\[([^\]|]+)\|([^\]]+)\]\]|@([a-zA-Z0-9._]*[a-zA-Z0-9_])|#([0-9A-Za-z가-힣_]+)/g;

export function parseRichText(input: string): RichToken[] {
  const tokens: RichToken[] = [];
  let last = 0;
  for (const m of input.matchAll(TOKEN_RE)) {
    const index = m.index ?? 0;
    if (index > last) tokens.push({ type: 'text', text: input.slice(last, index) });
    if (m[1] !== undefined) tokens.push({ type: 'link', target: m[1].trim(), label: m[2] });
    else if (m[3] !== undefined) tokens.push({ type: 'mention', handle: m[3] });
    else if (m[4] !== undefined) tokens.push({ type: 'tag', tag: m[4] });
    last = index + m[0].length;
  }
  if (last < input.length) tokens.push({ type: 'text', text: input.slice(last) });
  return tokens;
}

/** 표기를 걷어 낸 일반 텍스트 (검색·스니펫용) */
export function stripRichText(input: string): string {
  return parseRichText(input)
    .map((t) => {
      switch (t.type) {
        case 'text':
          return t.text;
        case 'link':
          return t.label;
        case 'mention':
          return '@' + t.handle;
        case 'tag':
          return '#' + t.tag;
      }
    })
    .join('');
}

/** 본문에 들어 있는 링크 대상 ID 목록 */
export function extractLinks(input: string): string[] {
  return parseRichText(input).flatMap((t) => (t.type === 'link' ? [t.target] : []));
}

export function extractMentions(input: string): string[] {
  return parseRichText(input).flatMap((t) => (t.type === 'mention' ? [t.handle] : []));
}

/* ---------- 다이어리·메신저 템플릿 ({{blankId}}) ---------- */

export type TemplateSegment = { type: 'text'; text: string } | { type: 'slot'; id: string };

const SLOT_RE = /\{\{\s*([a-zA-Z0-9_-]+)\s*\}\}/g;

export function parseTemplate(input: string): TemplateSegment[] {
  const out: TemplateSegment[] = [];
  let last = 0;
  for (const m of input.matchAll(SLOT_RE)) {
    const index = m.index ?? 0;
    if (index > last) out.push({ type: 'text', text: input.slice(last, index) });
    out.push({ type: 'slot', id: m[1] });
    last = index + m[0].length;
  }
  if (last < input.length) out.push({ type: 'text', text: input.slice(last) });
  return out;
}

export function templateSlots(input: string): string[] {
  return parseTemplate(input).flatMap((s) => (s.type === 'slot' ? [s.id] : []));
}

export function fillTemplate(input: string, values: Record<string, string | number>): string {
  return input.replace(SLOT_RE, (_, id: string) => (id in values ? String(values[id]) : `{{${id}}}`));
}
