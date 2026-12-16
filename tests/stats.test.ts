import { describe, expect, it } from 'vitest';
import { scenario, scenarioSource } from '../src/data';
import { createInitialState } from '../src/engine/progression';
import { fillTemplate, parseTemplate } from '../src/engine/richText';
import { blankDisplayValues, buildScenario } from '../src/engine/scenario';
import { computeEndingStats } from '../src/engine/stats';

describe('엔딩 통계 (데이터에서 계산)', () => {
  const state = { ...createInitialState(scenario), visited: ['blog-birth', 'blog-recital', 'kinder-recital'], scraps: ['blog-birth'] };
  const stats = computeEndingStats(scenario, state);
  const count = (c: string) => stats.byCategory.find((x) => x.category === c)!.count;

  it('근거 기록을 중복 없이 세고 공개 주체별로 나눈다', () => {
    expect(stats.total).toBe(12);
    expect(stats.selfCount).toBe(1);
    expect(count('parent')).toBe(3);
    expect(count('family')).toBe(2);
    expect(count('friend')).toBe(1);
    expect(count('institution')).toBe(4);
    expect(count('other')).toBe(1);
    expect(stats.byCategory.reduce((a, c) => a + c.count, 0)).toBe(stats.total);
  });

  it('가장 오래된 기록과 경과 시간을 계산한다', () => {
    expect(stats.oldest?.record.id).toBe('blog-birth');
    expect(stats.oldest?.year).toBe(2005);
    expect(stats.oldest?.daysAfterBirth).toBe(7);
    expect(stats.oldest?.yearsAgo).toBe(21);
  });

  it('플레이어의 탐색 기록을 반영한다', () => {
    expect(stats.visitedCount).toBe(3);
    expect(stats.scrapCount).toBe(1);
  });

  it('메신저 대본에 나온 순서대로 모든 이야기 조각과 출처를 정리한다', () => {
    const slots = scenarioSource.ending.messenger.script.flatMap((l) => parseTemplate(l.text).filter((s) => s.type === 'slot').map((s) => (s as { id: string }).id));
    expect(stats.messageFacts.map((f) => f.blank.id)).toEqual([...new Set(slots)]);
    expect(stats.messageFacts).toHaveLength(scenario.blanks.size);
    for (const f of stats.messageFacts) expect(f.sources.length).toBeGreaterThan(0);
  });

  it('데이터가 바뀌면 숫자도 바뀐다 (하드코딩 아님)', () => {
    const src = structuredClone(scenarioSource);
    const uni = src.diary.chapters.flatMap((c) => c.blanks).find((b) => b.id === 'university')!;
    uni.evidence = uni.evidence.filter((e) => !e.startsWith('profile:'));
    const s2 = computeEndingStats(buildScenario(src), createInitialState(scenario));
    expect(s2.selfCount).toBe(0);
    expect(s2.total).toBe(11);
  });

  it('메신저 대본의 빈칸은 다이어리 정답 표기로 채워진다', () => {
    const text = scenarioSource.ending.messenger.script.map((l) => fillTemplate(l.text, blankDisplayValues(scenario))).join('\n');
    expect(text).toContain('해바라기유치원');
    expect(text).toContain('5월 14일');
    expect(text).not.toMatch(/\{\{/);
  });
});
