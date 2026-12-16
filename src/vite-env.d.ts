/// <reference types="vite/client" />

declare module 'virtual:asset-index' {
  /** public/ 기준 상대 경로 목록. 예: assets/images/posts/IMG-BLOG-004.webp */
  const files: string[];
  export default files;
}
