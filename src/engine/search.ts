/**
 * 게임 내부 가상 문서 검색 엔진.
 * - 제목, 본문, 작성자, 태그, 키워드, 사이트 이름을 대상으로 부분 일치 검색
 * - 공백으로 나눈 모든 검색어가 들어 있어야 결과에 포함 (AND)
 * - 띄어쓰기 차이(토끼 인형 / 토끼인형)를 흡수
 */
import type { Scenario, WebRecord } from './scenario';

export interface SnippetPart {
  text: string;
  match: boolean;
}

export interface SearchHit {
  record: WebRecord;
  score: number;
  snippet: SnippetPart[];
}

interface IndexedField {
  value: string;
  compact: string;
  weight: number;
}

interface IndexEntry {
  record: WebRecord;
  fields: IndexedField[];
  bodyRaw: string;
}

export interface SearchIndex {
  entries: IndexEntry[];
}

const WEIGHTS = { title: 8, tags: 5, keywords: 4, author: 4, site: 2, body: 1 } as const;

export function normalizeForSearch(s: string): string {
  return s.normalize('NFC').toLowerCase();
}

export function tokenizeQuery(query: string): string[] {
  return normalizeForSearch(query)
    .split(/\s+/)
    .map((t) => t.replace(/^[#@]+/, '').replace(/[.,!?'"“”‘’『』「」〈〉《》()]+$/g, ''))
    .filter((t) => t.length > 0);
}

export function buildSearchIndex(scenario: Scenario): SearchIndex {
  const entries: IndexEntry[] = [];
  for (const record of scenario.records.values()) {
    if (!record.indexed) continue;
    const fields: IndexedField[] = (Object.keys(WEIGHTS) as (keyof typeof WEIGHTS)[]).map((key) => {
      const value = normalizeForSearch(record.text[key]);
      return { value, compact: value.replace(/\s+/g, ''), weight: WEIGHTS[key] };
    });
    entries.push({ record, fields, bodyRaw: record.text.body });
  }
  return { entries };
}

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  let count = 0;
  let i = haystack.indexOf(needle);
  while (i !== -1 && count < 3) {
    count++;
    i = haystack.indexOf(needle, i + needle.length);
  }
  return count;
}

export function search(index: SearchIndex, query: string): SearchHit[] {
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) return [];
  const hits: SearchHit[] = [];
  for (const entry of index.entries) {
    let score = 0;
    let allMatched = true;
    for (const token of tokens) {
      let tokenScore = 0;
      for (const f of entry.fields) {
        const n = Math.max(countOccurrences(f.value, token), countOccurrences(f.compact, token));
        tokenScore += n * f.weight;
      }
      if (tokenScore === 0) {
        allMatched = false;
        break;
      }
      score += tokenScore;
    }
    if (allMatched) hits.push({ record: entry.record, score, snippet: makeSnippet(entry.bodyRaw, tokens) });
  }
  hits.sort((a, b) => b.score - a.score || (b.record.date ?? '').localeCompare(a.record.date ?? ''));
  return hits;
}

export function makeSnippet(body: string, tokens: string[], before = 28, after = 72): SnippetPart[] {
  const text = body.replace(/\s+/g, ' ').trim();
  const lower = normalizeForSearch(text);
  let first = -1;
  for (const t of tokens) {
    const i = lower.indexOf(t);
    if (i !== -1 && (first === -1 || i < first)) first = i;
  }
  let start = 0;
  let end = Math.min(text.length, before + after);
  if (first !== -1) {
    start = Math.max(0, first - before);
    end = Math.min(text.length, first + after);
  }
  const slice = text.slice(start, end);
  const parts = highlight(slice, tokens);
  if (start > 0) parts.unshift({ text: '…', match: false });
  if (end < text.length) parts.push({ text: '…', match: false });
  return parts;
}

export function highlight(text: string, tokens: string[]): SnippetPart[] {
  if (tokens.length === 0) return [{ text, match: false }];
  const lower = normalizeForSearch(text);
  const marks = new Array<boolean>(text.length).fill(false);
  for (const t of tokens) {
    let i = lower.indexOf(t);
    while (i !== -1) {
      for (let k = i; k < i + t.length && k < marks.length; k++) marks[k] = true;
      i = lower.indexOf(t, i + t.length);
    }
  }
  const parts: SnippetPart[] = [];
  let cur = '';
  let curMatch = marks[0] ?? false;
  for (let i = 0; i < text.length; i++) {
    if (marks[i] !== curMatch) {
      if (cur) parts.push({ text: cur, match: curMatch });
      cur = '';
      curMatch = marks[i];
    }
    cur += text[i];
  }
  if (cur) parts.push({ text: cur, match: curMatch });
  return parts;
}
