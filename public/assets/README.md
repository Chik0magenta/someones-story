# 에셋 폴더

이 폴더에 파일을 넣으면 게임이 **코드 수정 없이** 자동으로 실제 파일을 사용합니다.
파일이 없으면 이미지는 시맨틱 플레이스홀더로, 소리는 합성음(또는 무음)으로 대체됩니다.

- 파일 이름은 `src/data/assets.json`, `src/data/audio.json`의 `path`와 같아야 합니다.
- 확장자는 달라도 됩니다. 이미지: webp → png → jpg → jpeg → avif → svg → gif 순서로 찾습니다.
  소리: mp3 → ogg → m4a → wav → webm → aac 순서로 찾습니다.
- 예: `assets/images/posts/IMG-BLOG-004.webp` 대신 `IMG-BLOG-004.png`를 넣어도 됩니다.
- 개발 서버 실행 중에 파일을 추가·삭제하면 화면이 자동으로 새로 고쳐집니다.

필요한 이미지와 소리 목록은 `docs/ASSET_LIST.md`를 보세요.
