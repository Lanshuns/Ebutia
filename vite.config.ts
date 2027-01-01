import { spawn } from 'child_process';
import { cpSync, mkdirSync } from 'fs';
import { resolve } from 'path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const COPIED = ['_locales', 'public/icons', 'public/fonts', 'CHANGELOG.md'];

function copyStaticFiles(browser: string, outDir: string): Plugin {
  return {
    name: 'copy-static-files',
    writeBundle() {
      mkdirSync(`${outDir}/assets`, { recursive: true });
      cpSync(`manifest.${browser}.json`, `${outDir}/manifest.json`);
      cpSync('src/styles/content.css', `${outDir}/assets/content.css`);
      for (const path of COPIED) cpSync(path, `${outDir}/${path}`, { recursive: true });
    },
  };
}

function watchContentScripts(browser: string): Plugin {
  let started = false;
  return {
    name: 'watch-content-scripts',
    closeBundle() {
      if (started) return;
      started = true;
      const child = spawn('node', ['scripts/build-content.js', '--watch', `--browser=${browser}`], { stdio: 'inherit' });
      process.on('exit', () => child.kill());
    },
  };
}

export default defineConfig(({ mode }) => {
  const browser = mode === 'firefox' ? 'firefox' : 'chrome';
  const isWatching = process.argv.includes('--watch');
  const outDir = `dist_${browser}`;

  return {
    plugins: [react(), copyStaticFiles(browser, outDir), isWatching && watchContentScripts(browser)],
    define: { 'process.env.BROWSER': JSON.stringify(browser) },
    publicDir: false,
    build: {
      outDir,
      sourcemap: isWatching,
      emptyOutDir: true,
      modulePreload: false,
      rollupOptions: {
        input: {
          popup: resolve(__dirname, 'src/popup/index.html'),
          allow: resolve(__dirname, 'src/allow/index.html'),
          ...(browser === 'chrome' && { hidden: resolve(__dirname, 'src/hidden/index.html') }),
          background: resolve(__dirname, 'src/background/index.ts'),
        },
        output: {
          entryFileNames: chunk => chunk.name === 'background' ? '[name].js' : 'assets/[name].[hash].js',
          chunkFileNames: 'assets/[name].[hash].js',
          assetFileNames: 'assets/[name].[hash].[ext]',
        },
      },
    },
  };
});
