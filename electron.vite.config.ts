import { defineConfig, externalizeDepsPlugin } from 'electron-vite';
import { transformAsync } from '@babel/core';
import linker from '@angular/compiler-cli/linker/babel';
import angular from '@analogjs/vite-plugin-angular';
import { resolve } from 'node:path';
export default defineConfig({
  main: { plugins: [externalizeDepsPlugin()] },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: { rollupOptions: { output: { format: 'cjs', entryFileNames: 'index.cjs' } } },
  },
  renderer: {
    root: 'src/renderer',
    publicDir: resolve('assets'),
    plugins: [
      angular({ tsconfig: resolve('tsconfig.app.json'), disableTypeChecking: false }),
      {
        name: 'angular-library-linker',
        async transform(code, id) {
          if (!id.includes('node_modules') || !code.includes('ɵɵngDeclare')) return;
          const result = await transformAsync(code, {
            filename: id,
            plugins: [[linker, { linkerJitMode: false }]],
            configFile: false,
            babelrc: false,
          });
          return result?.code ? { code: result.code, map: result.map } : undefined;
        },
      },
    ],
    optimizeDeps: { exclude: ['@angular/core', '@angular/common', '@angular/platform-browser'] },
    define: { ngDevMode: 'false' },
    worker: { format: 'es' },
    build: { rollupOptions: { input: resolve('src/renderer/index.html') } },
    server: { host: '127.0.0.1', port: 5173, strictPort: true },
  },
});
