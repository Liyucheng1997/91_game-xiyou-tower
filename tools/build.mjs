// 打包：src → dist/（单个脚本 + 样式 + 字体）。产物是普通脚本，双击 index.html 即可运行。
import esbuild from 'esbuild';
import fs from 'node:fs';

const watch = process.argv.includes('--watch');
const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const stamp = Date.now().toString(36);
const options = {
  entryPoints: { game: 'src/main.js' }, bundle: true, format: 'iife', target: 'es2021', minify: !watch, outdir: 'dist',
  loader: { '.webp': 'dataurl' }, charset: 'utf8', legalComments: 'none',
  banner: { js: `/* 八十一难 · 倒悬塔 v${version} · 使用 three.js (MIT) */` },
};
function copyStatic() {
  fs.mkdirSync('dist', { recursive: true });
  for (const f of ['title.woff2', 'body.woff2']) fs.copyFileSync(`src/gen/${f}`, `dist/${f}`);
  fs.copyFileSync('src/style.css', 'dist/style.css');
  fs.writeFileSync('index.html', fs.readFileSync('src/index.html', 'utf8').replaceAll('__V__', `${version}-${stamp}`));
}
copyStatic();
if (watch) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
  fs.watch('src', { recursive: true }, copyStatic);
  console.log('正在监听 src/');
} else {
  await esbuild.build(options);
  console.log(`dist/game.js ${(fs.statSync('dist/game.js').size / 1048576).toFixed(2)} MB`);
}
