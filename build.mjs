import * as esbuild from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';

process.chdir(import.meta.dirname);
rmSync('web/dist', { recursive: true, force: true });
mkdirSync('web/dist', { recursive: true });
cpSync('web/public', 'web/dist', { recursive: true });
for (const script of ['latin', 'arabic']) cpSync(`node_modules/@fontsource-variable/readex-pro/files/readex-pro-${script}-wght-normal.woff2`, `web/dist/${script}.woff2`);
await esbuild.build({
  entryPoints: ['web/src/main.tsx'], bundle: true, minify: true, format: 'esm', target: 'es2022', outdir: 'web/dist',
  jsx: 'automatic', jsxImportSource: 'preact', loader: { '.glsl': 'text' }, legalComments: 'eof',
});
