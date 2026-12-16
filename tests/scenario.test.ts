import { describe, expect, it } from 'vitest';
import { scenario } from '../src/data';
import { checkScenario, reachableRecords, recordFullText } from '../src/engine/scenarioCheck';
import { normalizeAnswer } from '../src/engine/validation';
import { categoryOf } from '../src/engine/scenario';

describe('시나리오 데이터 무결성', () => {
  const report = checkScenario(scenario);

  it('참조·해결 가능성·금지어 검사에 오류가 없다', () => {
    expect(report.errors).toEqual([]);
  });

  it('목표 분량을 만족한다 (사이트 3~4, 게시물 12~18 내외, 챕터 3 내외, 퍼즐 6~8)', () => {
    const contentSites = [...scenario.sites.values()].filter((s) => s.kind !== 'search');
    expect(scenario.sites.size).toBeGreaterThanOrEqual(3);
    expect(scenario.sites.size).toBeLessThanOrEqual(4);
    expect(contentSites.length).toBeGreaterThanOrEqual(3);
    const docs = scenario.source.documents.documents.length;
    expect(docs).toBeGreaterThanOrEqual(12);
    expect(docs).toBeLessThanOrEqual(20);
    expect(scenario.chapters.length).toBe(3);
    expect(scenario.blanks.size).toBeGreaterThanOrEqual(6);
    expect(scenario.blanks.size).toBeLessThanOrEqual(8);
  });

  it('모든 빈칸의 근거 기록은 검색 또는 링크로 도달할 수 있다', () => {
    const reach = reachableRecords(scenario);
    for (const b of scenario.blanks.values()) {
      expect(b.evidence.some((e) => reach.has(e)), b.id).toBe(true);
    }
  });

  it('텍스트 정답은 근거 기록(본문 또는 사진 속 단서)에 실제로 등장한다', () => {
    for (const b of scenario.blanks.values()) {
      if (b.type !== 'text') continue;
      const found = b.evidence.some((id) => {
        const r = scenario.records.get(id)!;
        return normalizeAnswer(recordFullText(scenario, r)).includes(normalizeAnswer(b.display));
      });
      expect(found, b.id).toBe(true);
    }
  });

  it('주인공 본인이 공개한 기록은 일부에 불과하다 (반전의 전제)', () => {
    const evidence = new Set([...scenario.blanks.values()].flatMap((b) => b.evidence));
    const self = [...evidence].filter((id) => categoryOf(scenario, scenario.records.get(id)!.authorId) === 'self');
    expect(self.length).toBeGreaterThan(0);
    expect(self.length).toBeLessThan(evidence.size / 3);
  });

  it('작성 시점과 인물의 나이가 모순되지 않는다 (주인공 출생 이전 기록 없음)', () => {
    const birth = scenario.protagonist.birthDate!;
    for (const r of scenario.records.values()) {
      if (r.date && r.authorId !== 'haebaragi') expect(r.date >= birth, r.id).toBe(true);
    }
  });
});
