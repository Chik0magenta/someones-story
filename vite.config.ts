/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/**
 * public/assets 아래에 실제로 존재하는 파일 목록을 `virtual:asset-index` 모듈로 제공합니다.
 * - 이미지·음원이 없으면 요청 자체를 하지 않으므로 404 없이 플레이스홀더/합성음으로 대체됩니다.
 * - 개발 서버에서는 파일을 추가·삭제하면 자동으로 새로고침됩니다.
 */
function assetIndexPlugin(): Plugin {
  const virtualId = 'virtual:asset-index';
  const resolvedId = '\0' + virtualId;
  let publicDir = 'public';

  const IGNORE = new Set(['.gitkeep', 'README.md', '.DS_Store', 'Thumbs.db']);
  const walk = (dir: string): string[] => {
    if (!existsSync(dir)) return [];
    const out: string[] = [];
    for (const name of readdirSync(dir)) {
      if (IGNORE.has(name)) continue;
      const full = join(dir, name);
      if (statSync(full).isDirectory()) out.push(...walk(full));
      else out.push(relative(publicDir, full).split(sep).join('/'));
    }
    return out;
  };

  return {
    name: 'someones-story-asset-index',
    configResolved(config) {
      publicDir = config.publicDir || 'public';
    },
    resolveId(id) {
      return id === virtualId ? resolvedId : undefined;
    },
    load(id) {
      if (id !== resolvedId) return undefined;
      const files = walk(join(publicDir, 'assets')).sort();
      return `export default ${JSON.stringify(files)};`;
    },
    configureServer(server) {
      const assetsDir = join(publicDir, 'assets');
      const refresh = (file: string) => {
        if (!file.startsWith(assetsDir)) return;
        const mod = server.moduleGraph.getModuleById(resolvedId);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.add(assetsDir);
      server.watcher.on('add', refresh);
      server.watcher.on('unlink', refresh);
    },
  };
}

export default defineConfig({
  // GitHub Pages의 하위 경로(/저장소이름/)에서도 동작하도록 상대 경로로 빌드합니다.
  base: './',
  plugins: [react(), assetIndexPlugin()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
