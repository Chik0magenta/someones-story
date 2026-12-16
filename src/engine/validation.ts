/**
 * 다이어리 빈칸 정답 검증. LLM·외부 API 없이 결정적으로 동작합니다.
 * - 공백·대소문자·괄호/문장부호 정규화
 * - 허용 정답 목록, 무시할 앞뒤 말(ignoreAffixes), 흔한 존댓말 어미(…요, …입니다)
 * - 날짜: 5월 14일 / 5/14 / 05-14 / 0514 / 2005.05.14 등
 * - 근거 기록 첨부(requireEvidence)
 */
import type { Blank, Chapter, DialogueData } from '../types/scenario';

export type BlankStatus = 'correct' | 'empty' | 'near' | 'wrong' | 'needsEvidence' | 'evidenceMismatch';

export interface BlankResult {
  status: BlankStatus;
  message?: string;
}

const PUNCT_RE = /[\s​ 『』「」《》〈〉<>()[\]{}"'“”‘’`.,·・!?~\-_:;…/\\|*]/g;
const POLITE_ENDINGS = ['입니다', '이에요', '예요', '이요', '요'];

export function normalizeAnswer(s: string): string {
  return s.normalize('NFC').toLowerCase().replace(PUNCT_RE, '');
}

/** 앞뒤에 붙은 무시할 말을 반복해서 걷어 냅니다 (남는 글자가 없으면 걷지 않음) */
export function stripAffixes(normalized: string, affixes: string[]): string {
  const list = affixes.map(normalizeAnswer).filter(Boolean).sort((a, b) => b.length - a.length);
  let cur = normalized;
  let changed = true;
  while (changed) {
    changed = false;
    for (const a of list) {
      if (cur.length > a.length && cur.endsWith(a)) {
        cur = cur.slice(0, -a.length);
        changed = true;
      } else if (cur.length > a.length && cur.startsWith(a)) {
        cur = cur.slice(a.length);
        changed = true;
      }
    }
  }
  return cur;
}

/** 비교 후보: 원형 → 무시할 말 제거 → 존댓말 어미 제거 */
export function answerVariants(input: string, affixes: string[] = []): string[] {
  const base = normalizeAnswer(input);
  const out = new Set<string>([base]);
  const stripped = stripAffixes(base, affixes);
  out.add(stripped);
  for (const s of [base, stripped]) {
    for (const end of POLITE_ENDINGS) {
      if (s.length > end.length && s.endsWith(end)) {
        const t = s.slice(0, -end.length);
        out.add(t);
        out.add(stripAffixes(t, affixes));
      }
    }
  }
  out.delete('');
  return [...out];
}

export interface ParsedDate {
  year?: number;
  month: number;
  day: number;
}

export function parseDateInput(raw: string): ParsedDate | null {
  const s = raw.normalize('NFC').trim().replace(/\s+/g, ' ');
  const valid = (m: number, d: number) => m >= 1 && m <= 12 && d >= 1 && d <= 31;
  let m: RegExpMatchArray | null;

  // 2005년 5월 14일 / 2005.05.14 / 2005-5-14 / 2005/05/14
  m = s.match(/(\d{4})\s*(?:년|[.\-/])\s*(\d{1,2})\s*(?:월|[.\-/])\s*(\d{1,2})\s*일?/);
  if (m) {
    const r = { year: +m[1], month: +m[2], day: +m[3] };
    return valid(r.month, r.day) ? r : null;
  }
  // 20050514
  m = s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m) {
    const r = { year: +m[1], month: +m[2], day: +m[3] };
    return valid(r.month, r.day) ? r : null;
  }
  // 5월 14일
  m = s.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일?/);
  if (m) return valid(+m[1], +m[2]) ? { month: +m[1], day: +m[2] } : null;
  // 5/14, 05-14, 5.14
  m = s.match(/^(\d{1,2})\s*[.\-/]\s*(\d{1,2})\s*\.?\s*(?:일)?$/);
  if (m) return valid(+m[1], +m[2]) ? { month: +m[1], day: +m[2] } : null;
  // 0514, 514
  m = s.match(/^(\d{1,2})(\d{2})$/);
  if (m) return valid(+m[1], +m[2]) ? { month: +m[1], day: +m[2] } : null;
  return null;
}

function expectedDate(blank: Blank): ParsedDate | null {
  if (blank.date) {
    const [y, mo, d] = blank.date.split('-').map(Number);
    return { year: y, month: mo, day: d };
  }
  return blank.answers.map(parseDateInput).find(Boolean) ?? null;
}

export type AnswerCheck =
  | { status: 'correct' }
  | { status: 'empty' }
  | { status: 'near'; message: string }
  | { status: 'wrong' };

export function checkAnswer(blank: Blank, input: string, feedback?: Pick<DialogueData['feedback'], 'dateYearMismatch'>): AnswerCheck {
  if (!input || !input.trim()) return { status: 'empty' };

  if (blank.type === 'date') {
    const want = expectedDate(blank);
    const got = parseDateInput(input);
    if (want && got) {
      if (got.month === want.month && got.day === want.day) {
        if (got.year !== undefined && want.year !== undefined && got.year !== want.year) {
          return { status: 'near', message: feedback?.dateYearMismatch ?? '월과 일은 맞는 것 같아요. 연도를 다시 확인해 볼까요?' };
        }
        return { status: 'correct' };
      }
      for (const nm of blank.nearMisses ?? []) {
        for (const a of nm.answers) {
          const d = parseDateInput(a);
          if (d && d.month === got.month && d.day === got.day) return { status: 'near', message: nm.message };
        }
      }
    }
    return { status: 'wrong' };
  }

  const affixes = blank.ignoreAffixes ?? [];
  const variants = answerVariants(input, affixes);
  const accepted = new Set(blank.answers.flatMap((a) => answerVariants(a, affixes)));
  if (variants.some((v) => accepted.has(v))) return { status: 'correct' };

  for (const nm of blank.nearMisses ?? []) {
    const near = new Set(nm.answers.map(normalizeAnswer));
    if (variants.some((v) => near.has(v))) return { status: 'near', message: nm.message };
  }
  return { status: 'wrong' };
}

export function checkBlank(
  blank: Blank,
  input: string,
  attachment: string | undefined,
  feedback: DialogueData['feedback'],
  pickWrong: () => string = () => feedback.wrong[0],
): BlankResult {
  const a = checkAnswer(blank, input, feedback);
  switch (a.status) {
    case 'empty':
      return { status: 'empty', message: feedback.empty };
    case 'near':
      return { status: 'near', message: a.message };
    case 'wrong':
      return { status: 'wrong', message: pickWrong() };
    case 'correct':
      if (blank.requireEvidence) {
        if (!attachment) return { status: 'needsEvidence', message: feedback.evidenceRequired };
        if (!blank.evidence.includes(attachment)) return { status: 'evidenceMismatch', message: feedback.evidenceMismatch };
      }
      return { status: 'correct', message: feedback.correct };
  }
}

export interface ChapterEvaluation {
  chapterId: string;
  results: Record<string, BlankResult>;
  newlySolved: string[];
  chapterComplete: boolean;
}

export function evaluateChapter(
  chapter: Chapter,
  answers: Record<string, string>,
  attachments: Record<string, string | undefined>,
  solved: Record<string, boolean>,
  feedback: DialogueData['feedback'],
  random: () => number = Math.random,
): ChapterEvaluation {
  const results: Record<string, BlankResult> = {};
  const newlySolved: string[] = [];
  for (const blank of chapter.blanks) {
    if (solved[blank.id]) {
      results[blank.id] = { status: 'correct' };
      continue;
    }
    const pickWrong = () => feedback.wrong[Math.floor(random() * feedback.wrong.length) % feedback.wrong.length];
    const r = checkBlank(blank, answers[blank.id] ?? '', attachments[blank.id], feedback, pickWrong);
    results[blank.id] = r;
    if (r.status === 'correct') newlySolved.push(blank.id);
  }
  const chapterComplete = chapter.blanks.every((b) => results[b.id].status === 'correct');
  return { chapterId: chapter.id, results, newlySolved, chapterComplete };
}
