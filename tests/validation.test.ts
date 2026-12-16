import { describe, expect, it } from 'vitest';
import { scenario } from '../src/data';
import { checkAnswer, checkBlank, evaluateChapter, normalizeAnswer, parseDateInput } from '../src/engine/validation';

const blank = (id: string) => scenario.blanks.get(id)!;
const feedback = scenario.source.dialogue.feedback;
const status = (id: string, input: string) => checkAnswer(blank(id), input, feedback).status;
const messageOf = (r: ReturnType<typeof checkAnswer>) => ('message' in r ? r.message : undefined);

describe('정답 정규화', () => {
  it('공백·대소문자·괄호·문장부호를 무시한다', () => {
    expect(normalizeAnswer(' 『달토끼의  소원』! ')).toBe('달토끼의소원');
    expect(normalizeAnswer('Hello World')).toBe('helloworld');
  });
});

describe('텍스트 빈칸', () => {
  it('허용 정답과 띄어쓰기 변형을 받아들인다', () => {
    expect(status('doll', '몽실이')).toBe('correct');
    expect(status('doll', '몽실')).toBe('correct');
    expect(status('picturebook', '몽실이의긴여행')).toBe('correct');
    expect(status('play', '『달토끼의 소원』')).toBe('correct');
    expect(status('kindergarten', '해바라기 유치원')).toBe('correct');
  });

  it('흔한 존댓말 어미를 무시한다', () => {
    expect(status('doll', '몽실이요')).toBe('correct');
    expect(status('teacher', '박은주 선생님이에요')).toBe('correct');
  });

  it('지정한 앞뒤 말(호칭·반·학과)을 무시한다', () => {
    expect(status('teacher', '박은주 선생님')).toBe('correct');
    expect(status('teacher', '박은주쌤')).toBe('correct');
    expect(status('teacher', '담임 박은주')).toBe('correct');
    expect(status('kindergarten', '해바라기유치원 별님반')).toBe('correct');
    expect(status('university', '솔빛대 시각디자인과')).toBe('correct');
  });

  it('앞뒤 말만 입력하면 정답이 아니다', () => {
    expect(status('teacher', '선생님')).not.toBe('correct');
    expect(status('kindergarten', '별님반')).toBe('near');
  });

  it('근접 오답에는 맞춤 안내를 준다', () => {
    const r = checkAnswer(blank('play'), '토끼와 거북이', feedback);
    expect(r.status).toBe('near');
    expect(messageOf(r)).toContain('다른 반');
    expect(status('teacher', '은주 선생님')).toBe('near');
    expect(status('picturebook', '몽실이')).toBe('near');
  });

  it('관계없는 답은 오답, 빈칸은 empty', () => {
    expect(status('doll', '뭉치')).toBe('wrong');
    expect(status('doll', '   ')).toBe('empty');
  });
});

describe('날짜 빈칸', () => {
  it('여러 날짜 형식을 이해한다', () => {
    for (const s of ['5월 14일', '5/14', '05-14', '0514', '5.14', '2005.05.14', '2005-5-14', '2005년 5월 14일', '05월14일']) {
      expect(status('birthday', s), s).toBe('correct');
    }
  });

  it('연도만 틀리면 따로 안내한다', () => {
    const r = checkAnswer(blank('birthday'), '2006-05-14', feedback);
    expect(r.status).toBe('near');
    expect(messageOf(r)).toBe(feedback.dateYearMismatch);
  });

  it('함정 날짜에는 맞춤 안내를 준다', () => {
    expect(status('birthday', '5월 13일')).toBe('near');
    expect(status('birthday', '5/21')).toBe('near');
    expect(status('birthday', '6월 1일')).toBe('wrong');
  });

  it('parseDateInput', () => {
    expect(parseDateInput('2005년 5월 14일')).toMatchObject({ year: 2005, month: 5, day: 14 });
    expect(parseDateInput('5/14')).toMatchObject({ month: 5, day: 14 });
    expect(parseDateInput('13월 40일')).toBeNull();
    expect(parseDateInput('몽실이')).toBeNull();
  });
});

describe('근거 기록 첨부', () => {
  const b = blank('birthday');
  it('requireEvidence 빈칸은 근거 없이는 완성되지 않는다', () => {
    expect(checkBlank(b, '5월 14일', undefined, feedback).status).toBe('needsEvidence');
  });
  it('관계없는 기록을 붙이면 evidenceMismatch', () => {
    expect(checkBlank(b, '5월 14일', 'blog-recital', feedback).status).toBe('evidenceMismatch');
  });
  it('근거 목록의 기록을 붙이면 정답', () => {
    expect(checkBlank(b, '5월 14일', 'blog-birth', feedback).status).toBe('correct');
    expect(checkBlank(b, '5월 14일', 'moment-aunt-dol', feedback).status).toBe('correct');
  });
  it('requireEvidence가 아닌 빈칸은 근거 없이도 정답', () => {
    expect(checkBlank(blank('doll'), '몽실이', undefined, feedback).status).toBe('correct');
  });
});

describe('챕터 판정', () => {
  const ch1 = scenario.chapters[0];
  it('맞춘 것만 newlySolved에 들어가고, 모두 맞아야 chapterComplete', () => {
    const ev = evaluateChapter(ch1, { birthday: '5월 14일', doll: '몽실이' }, {}, {}, feedback);
    expect(ev.newlySolved).toEqual(['doll']);
    expect(ev.results.birthday.status).toBe('needsEvidence');
    expect(ev.chapterComplete).toBe(false);

    const ev2 = evaluateChapter(ch1, { birthday: '5월 14일' }, { birthday: 'blog-birth' }, { doll: true }, feedback);
    expect(ev2.newlySolved).toEqual(['birthday']);
    expect(ev2.chapterComplete).toBe(true);
  });
});
