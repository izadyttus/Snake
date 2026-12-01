import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Gra lokalna: jeden samowystarczalny plik snake.html (JS i CSS wewnątrz), otwierany dwuklikiem z dysku.
// SNAKE_LOCAL_TEST=1 → osobny build do e2e (krótka partia); plik dla użytkowniczki zawsze z DEFAULT_CONFIG.
const test = process.env.SNAKE_LOCAL_TEST === '1';

export default defineConfig({
  plugins: [viteSingleFile({ outputFileName: 'snake.html' })],
  define: { 'import.meta.env.SNAKE_LOCAL_TEST': JSON.stringify(test ? '1' : '') },
  build: {
    outDir: test ? 'dist-local-test' : 'dist-local',
    emptyOutDir: true,
    rollupOptions: { input: 'local.html' },
  },
});
