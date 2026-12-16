/**
 * 엔딩 해설용 통계. 모든 수치는 시나리오 데이터와 플레이 기록에서 계산합니다 (하드코딩 금지).
 */
import type { Blank, PublisherCategory } from '../types/scenario';
import { parseTemplate } from './richText';
import type { GameState } from './progression';
import type { Scenario, WebRecord } from './scenario';
import { categoryOf } from './scenario';

export const CATEGORY_ORDER: PublisherCategory[] = ['self', 'parent', 'family', 'friend', 'institution', 'other'];

export interface CategoryCount {
  category: PublisherCategory;
  count: number;
  records: WebRecord[];
}

export interface MessageFact {
  blank: Blank;
  sources: WebRecord[];
}

export interface EndingStats {
  /** 정답 근거로 쓰인 기록 (중복 제거) */
  evidenceRecords: WebRecord[];
  total: number;
  selfCount: number;
  byCategory: CategoryCount[];
  oldest?: { record: WebRecord; year: number; daysAfterBirth?: number; yearsAgo: number };
  visitedCount: number;
  scrapCount: number;
  /** 메신저 대본에 등장한 순서대로, 사용된 이야기 조각과 그 출처 */
  messageFacts: MessageFact[];
}

const dayMs = 24 * 60 * 60 * 1000;
const toUtc = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, (m ?? 1) - 1, d ?? 1);
};

export function computeEndingStats(scenario: Scenario, state: GameState): EndingStats {
  const seen = new Set<string>();
  const evidenceRecords: WebRecord[] = [];
  for (const ch of scenario.chapters) {
    for (const b of ch.blanks) {
      for (const id of b.evidence) {
        const r = scenario.records.get(id);
        if (r && !seen.has(id)) {
          seen.add(id);
          evidenceRecords.push(r);
        }
      }
    }
  }

  const byCategory: CategoryCount[] = CATEGORY_ORDER.map((category) => {
    const records = evidenceRecords.filter((r) => categoryOf(scenario, r.authorId) === category);
    return { category, count: records.length, records };
  });

  const dated = evidenceRecords.filter((r) => r.date).sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''));
  const present = scenario.source.ending.presentDate;
  let oldest: EndingStats['oldest'];
  if (dated.length) {
    const rec = dated[0];
    const year = Number(rec.date!.slice(0, 4));
    const birth = scenario.protagonist.birthDate;
    const daysAfterBirth = birth ? Math.round((toUtc(rec.date!) - toUtc(birth)) / dayMs) : undefined;
    const yearsAgo = Number(present.slice(0, 4)) - year;
    oldest = { record: rec, year, daysAfterBirth, yearsAgo };
  }

  const messageFacts: MessageFact[] = [];
  const used = new Set<string>();
  for (const line of scenario.source.ending.messenger.script) {
    for (const seg of parseTemplate(line.text)) {
      if (seg.type !== 'slot' || used.has(seg.id)) continue;
      const blank = scenario.blanks.get(seg.id);
      if (!blank) continue;
      used.add(seg.id);
      messageFacts.push({ blank, sources: blank.evidence.map((id) => scenario.records.get(id)).filter((r): r is WebRecord => !!r) });
    }
  }

  return {
    evidenceRecords,
    total: evidenceRecords.length,
    selfCount: byCategory.find((c) => c.category === 'self')?.count ?? 0,
    byCategory,
    oldest,
    visitedCount: state.visited.length,
    scrapCount: state.scraps.length,
    messageFacts,
  };
}
