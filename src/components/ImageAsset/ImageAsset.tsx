import { useState, type CSSProperties } from 'react';
import { useGame } from '../../app/GameContext';
import { IMAGE_EXTENSIONS, assetUrl, findAssetFile } from '../../engine/assetIndex';
import type { ImageAssetSpec } from '../../types/scenario';

export type ImageVariant = 'full' | 'compact' | 'avatar' | 'background' | 'portrait' | 'thumb';

interface Props {
  id: string;
  variant?: ImageVariant;
  className?: string;
  /** 접근성용 대체 텍스트 (없으면 매니페스트의 description) */
  alt?: string;
  /** 퍼즐 단서를 보여 줄지 (기본: 퍼즐 관련 이미지일 때) */
  showClues?: boolean;
  style?: CSSProperties;
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
export function ratioLabel(w: number, h: number): string {
  const g = gcd(w, h);
  const r = `${w / g}:${h / g}`;
  return r.length > 7 ? `${(w / h).toFixed(2)}:1` : r;
}

/**
 * 공통 이미지 컴포넌트.
 * 파일이 있으면 실제 이미지를, 없으면 같은 종횡비의 시맨틱 플레이스홀더를 표시합니다.
 */
export function ImageAsset({ id, variant = 'full', className = '', alt, showClues, style }: Props) {
  const { scenario } = useGame();
  const spec = scenario.assets.get(id);
  const [failed, setFailed] = useState(false);

  if (!spec) {
    return (
      <div className={`ph ph--missing ${className}`} role="img" aria-label={`알 수 없는 이미지 ${id}`} style={style}>
        <span className="ph__id">{id}</span>
        <span>assets.json에 없는 이미지</span>
      </div>
    );
  }

  const file = findAssetFile(spec.path, IMAGE_EXTENSIONS);
  const aspect: CSSProperties = { aspectRatio: `${spec.width} / ${spec.height}`, ...style };
  const altText = alt ?? spec.description;

  if (file && !failed) {
    // 사진 속 글씨 같은 단서는 화면을 볼 수 없는 플레이어에게도 전해져야 한다
    const fullAlt = alt ?? [spec.description, ...spec.visualClues].join(' ');
    return (
      <div className={`img-asset img-asset--${variant} ${className}`} style={aspect}>
        <img src={assetUrl(file)} alt={fullAlt} loading="lazy" decoding="async" onError={() => setFailed(true)} />
      </div>
    );
  }

  return <Placeholder spec={spec} variant={variant} className={className} style={aspect} showClues={showClues ?? spec.puzzleRelevant} altText={altText} />;
}

function Placeholder({
  spec,
  variant,
  className,
  style,
  showClues,
  altText,
}: {
  spec: ImageAssetSpec;
  variant: ImageVariant;
  className: string;
  style: CSSProperties;
  showClues: boolean;
  altText: string;
}) {
  const size = `${spec.width}×${spec.height} · ${ratioLabel(spec.width, spec.height)}`;
  const tooltip = `${spec.id} (${size})\n${spec.description}\n스타일: ${spec.style}${spec.visualClues.length ? '\n보이는 것: ' + spec.visualClues.join(' / ') : ''}`;
  const label = `이미지 준비 중 — ${altText}${spec.visualClues.length ? ' 보이는 것: ' + spec.visualClues.join(' ') : ''}`;

  if (variant === 'avatar') {
    return (
      <div className={`ph ph--avatar ${className}`} style={style} role="img" aria-label={label} title={tooltip} data-asset-id={spec.id}>
        <span aria-hidden="true">{spec.id.replace('IMG-', '').replace('PROFILE-', 'P')}</span>
      </div>
    );
  }

  if (variant === 'background') {
    return (
      <div className={`ph ph--background ${className}`} style={style} role="img" aria-label={label} data-asset-id={spec.id}>
        <span className="ph__tag" title={tooltip}>
          {spec.id} · {size} · {spec.description}
        </span>
      </div>
    );
  }

  if (variant === 'portrait') {
    return (
      <div className={`ph ph--portrait ${className}`} style={style} role="img" aria-label={label} title={tooltip} data-asset-id={spec.id}>
        <div className="ph__silhouette" aria-hidden="true">
          <span className="ph__head" />
          <span className="ph__body" />
        </div>
        <span className="ph__tag">
          {spec.id} · {size}
        </span>
      </div>
    );
  }

  if (variant === 'thumb') {
    return (
      <div className={`ph ph--thumb ${className}`} style={style} role="img" aria-label={label} title={tooltip} data-asset-id={spec.id}>
        <span className="ph__id">{spec.id}</span>
      </div>
    );
  }

  const compact = variant === 'compact';
  return (
    <figure className={`ph ph--${variant} ${className}`} style={style} role="img" aria-label={label} title={tooltip} data-asset-id={spec.id}>
      <div className="ph__meta">
        <span className="ph__camera" aria-hidden="true">
          ◐
        </span>
        <span className="ph__id">{spec.id}</span>
        <span className="ph__size">{size}</span>
      </div>
      <p className="ph__desc">{spec.description}</p>
      {showClues && spec.visualClues.length > 0 && (
        <div className="ph__clues">
          <strong>사진에서 보이는 것</strong>
          <ul>
            {spec.visualClues.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      )}
      {!compact && <p className="ph__style">{spec.style}</p>}
    </figure>
  );
}
