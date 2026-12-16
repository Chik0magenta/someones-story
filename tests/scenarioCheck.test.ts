import { describe, expect, it } from 'vitest';
import { scenarioSource } from '../src/data';
import { buildScenario } from '../src/engine/scenario';
import { checkScenario } from '../src/engine/scenarioCheck';
import type { ScenarioSource } from '../src/types/scenario';

/** 원본을 복사해 한 군데를 망가뜨린 뒤 검사기가 잡아내는지 확인 */
function broken(mutate: (src: ScenarioSource) => void) {
  const src = structuredClone(scenarioSource);
  mutate(src);
  return checkScenario(buildScenario(src)).errors.join('\n');
}
const doc = (src: ScenarioSource, id: string) => src.documents.documents.find((d) => d.id === id)!;
const blank = (src: ScenarioSource, id: string) => src.diary.chapters.flatMap((c) => c.blanks).find((b) => b.id === id)!;

describe('시나리오 검사기가 잘못된 데이터를 잡아낸다', () => {
  it('엔딩 이전 콘텐츠의 반전 금지어', () => {
    expect(broken((s) => doc(s, 'blog-dol').body.push('이건 피싱 연습이에요'))).toContain('피싱');
    expect(broken((s) => s.dialogue.tutorial.push({ speaker: 'guide', text: '신상을 털어 봐요' }))).toContain('신상');
  });

  it('없는 문서로 가는 링크와 없는 계정 멘션', () => {
    expect(broken((s) => doc(s, 'blog-dol').body.push('[[no-such-doc|여기]]'))).toContain('no-such-doc');
    expect(broken((s) => doc(s, 'blog-dol').body.push('@nobody.here 안녕'))).toContain('nobody.here');
  });

  it('근거 기록에 나오지 않는 정답', () => {
    expect(broken((s) => (blank(s, 'doll').evidence = ['blog-birth']))).toContain('doll');
  });

  it('검색·링크로 도달할 수 없는 근거', () => {
    expect(
      broken((s) => {
        // 블로그 글은 블로그 홈 목록으로 도달할 수 있으므로, 메뉴에도 없고 검색도 안 되는 기관 페이지로 만든다
        s.documents.documents.push({ ...structuredClone(doc(s, 'kinder-teachers')), id: 'hidden-page', type: 'page', path: '/hidden', indexed: false });
        blank(s, 'teacher').evidence = ['hidden-page'];
      }),
    ).toContain('도달');
  });

  it('근접 오답이 정답으로 처리되는 설정', () => {
    expect(broken((s) => blank(s, 'doll').nearMisses!.push({ answers: ['몽실이'], message: 'x' }))).toContain('근접 오답');
  });

  it('메신저 대본의 없는 빈칸', () => {
    expect(broken((s) => s.ending.messenger.script.push({ from: 'me', text: '{{ghost}}' }))).toContain('ghost');
  });

  it('없는 이미지 참조', () => {
    expect(broken((s) => (doc(s, 'blog-dol').images = [{ assetId: 'IMG-NOPE' }]))).toContain('IMG-NOPE');
  });

  it('이야기 속 오늘보다 미래의 기록', () => {
    expect(broken((s) => (doc(s, 'blog-dol').publishedAt = '2030-01-01'))).toContain('미래');
  });
});
