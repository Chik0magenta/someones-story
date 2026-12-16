import { Fragment, type ReactNode } from 'react';
import { parseTemplate } from '../../engine/richText';
import type { Chapter } from '../../types/scenario';

/** 문단 템플릿을 렌더링합니다. renderSlot이 빈칸 자리를 그립니다. */
export function StoryParagraphs({ chapter, renderSlot }: { chapter: Chapter; renderSlot: (blankId: string) => ReactNode }) {
  return (
    <>
      {chapter.paragraphs.map((p, i) => (
        <p key={i} className="story__para">
          {parseTemplate(p).map((seg, j) => (seg.type === 'text' ? <Fragment key={j}>{seg.text}</Fragment> : <Fragment key={j}>{renderSlot(seg.id)}</Fragment>))}
        </p>
      ))}
    </>
  );
}

/** 완성된 문장 (모든 빈칸이 정답 표시값으로 채워짐) */
export function CompletedStory({ chapter, display }: { chapter: Chapter; display: (blankId: string) => string }) {
  return (
    <StoryParagraphs
      chapter={chapter}
      renderSlot={(id) => (
        <span className="story__filled" data-blank={id}>
          {display(id)}
        </span>
      )}
    />
  );
}
