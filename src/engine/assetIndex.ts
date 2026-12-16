/**
 * 실제로 존재하는 에셋 파일 찾기.
 * 매니페스트의 path와 같은 이름이면 확장자가 달라도 인식합니다.
 */
import files from 'virtual:asset-index';

const available = new Set(files);

export const IMAGE_EXTENSIONS = ['webp', 'png', 'jpg', 'jpeg', 'avif', 'svg', 'gif'];
export const AUDIO_EXTENSIONS = ['mp3', 'ogg', 'm4a', 'wav', 'webm', 'aac'];

export function findAssetFile(path: string, extensions: string[]): string | null {
  const clean = path.replace(/^\/+/, '');
  if (available.has(clean)) return clean;
  const base = clean.replace(/\.[a-z0-9]+$/i, '');
  for (const ext of extensions) {
    const candidate = `${base}.${ext}`;
    if (available.has(candidate)) return candidate;
  }
  return null;
}

/** 배포 위치(GitHub Pages 하위 경로 포함)에 맞는 URL */
export function assetUrl(file: string): string {
  return import.meta.env.BASE_URL + file;
}

export function availableAssetCount(): number {
  return available.size;
}
