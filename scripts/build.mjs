import { build } from 'esbuild';
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { copyLocalConfigIfPresent, copyRatingAssets } from './distribution.mjs';
import { createExtensionManifest } from './site-manifest.mjs';

const root = resolve(import.meta.dirname, '..');
const output = resolve(root, 'dist');
const baseManifest = JSON.parse(await readFile(resolve(root, 'manifest.json'), 'utf8'));
const siteCatalog = JSON.parse(await readFile(resolve(root, 'src/sites/catalog.json'), 'utf8'));
const extensionManifest = createExtensionManifest(baseManifest, siteCatalog);
const keeplinksConfig = JSON.parse(await readFile(resolve(root, 'src/collectors/keeplinks/config.json'), 'utf8'));
const filecryptConfig = JSON.parse(await readFile(resolve(root, 'src/collectors/filecrypt/config.json'), 'utf8'));
const controlcConfig = JSON.parse(await readFile(resolve(root, 'src/collectors/controlc/config.json'), 'utf8'));
const keepshieldConfig = JSON.parse(await readFile(resolve(root, 'src/collectors/keepshield/config.json'), 'utf8'));
extensionManifest.host_permissions = [...new Set([
  ...extensionManifest.host_permissions,
  ...[keeplinksConfig, filecryptConfig, keepshieldConfig].flatMap(config => config.origins.map(origin => origin + '/*')),
  controlcConfig.origin + '/*',
])];
for (const [name, config] of [['keeplinks', keeplinksConfig], ['filecrypt', filecryptConfig], ['controlc', controlcConfig], ['keepshield', keepshieldConfig]]) {
  extensionManifest.content_scripts.push({ matches: config.matches, js: [name + '.js'], run_at: 'document_idle' });
}

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await mkdir(resolve(output, 'icons'), { recursive: true });

await Promise.all([
  build({ entryPoints: [resolve(root, 'src/amule/webui-entry.ts')], outfile: resolve(output, 'amule-webui.js'), bundle: true, format: 'iife', platform: 'browser', target: 'chrome120', sourcemap: false }),
  build({ entryPoints: [resolve(root, 'src/search/page.ts')], outfile: resolve(output, 'search.js'), bundle: true, format: 'esm', platform: 'browser', target: 'chrome120', sourcemap: false }),
  build({
    entryPoints: [resolve(root, 'src/collectors/filecrypt/index.ts')],
    outfile: resolve(output, 'filecrypt.js'), bundle: true, format: 'iife',
    platform: 'browser', target: 'chrome120', sourcemap: false,
  }),
  build({
    entryPoints: [resolve(root, 'src/collectors/keeplinks/index.ts')],
    outfile: resolve(output, 'keeplinks.js'), bundle: true, format: 'iife',
    platform: 'browser', target: 'chrome120', sourcemap: false,
  }),
  build({
    entryPoints: [resolve(root, 'src/collectors/controlc/index.ts')],
    outfile: resolve(output, 'controlc.js'), bundle: true, format: 'iife',
    platform: 'browser', target: 'chrome120', sourcemap: false,
  }),
  build({
    entryPoints: [resolve(root, 'src/collectors/keepshield/index.ts')],
    outfile: resolve(output, 'keepshield.js'), bundle: true, format: 'iife',
    platform: 'browser', target: 'chrome120', sourcemap: false,
  }),
  build({
    entryPoints: [resolve(root, 'src/settings-file.ts')],
    outfile: resolve(output, 'settings-file.js'), bundle: true, format: 'esm',
    platform: 'browser', target: 'chrome120', sourcemap: false,
  }),
  build({
    entryPoints: [resolve(root, 'src/workflow-runner/index.ts')],
    outfile: resolve(output, 'workflow-runner.js'), bundle: true, format: 'esm',
    platform: 'browser', target: 'chrome120', sourcemap: false,
  }),
  build({
    entryPoints: [resolve(root, 'src/background/index.ts')],
    outfile: resolve(output, 'background.js'), bundle: true, format: 'esm',
    platform: 'browser', target: 'chrome120', sourcemap: false,
  }),
  build({
    entryPoints: [resolve(root, 'src/content/index.ts')],
    outfile: resolve(output, 'content.js'), bundle: true, format: 'iife',
    platform: 'browser', target: 'chrome120', sourcemap: false,
  }),
  build({
    entryPoints: [resolve(root, 'src/sidebar/index.ts')],
    outfile: resolve(output, 'sidebar.js'), bundle: true, format: 'esm',
    platform: 'browser', target: 'chrome120', sourcemap: false,
  }),
  build({
    entryPoints: [resolve(root, 'src/log-directory/index.ts')],
    outfile: resolve(output, 'log-directory.js'), bundle: true, format: 'esm',
    platform: 'browser', target: 'chrome120', sourcemap: false,
  }),
]);

await Promise.all([
  copyFile(resolve(root, 'src/search/search.html'), resolve(output, 'search.html')),
  copyFile(resolve(root, 'src/search/search.css'), resolve(output, 'search.css')),
  copyFile(resolve(root, 'src/seerr/drawer.css'), resolve(output, 'seerr-drawer.css')),
  copyFile(resolve(root, 'src/ui/season-filter.css'), resolve(output, 'season-filter.css')),
  copyFile(resolve(root, 'src/settings-file.html'), resolve(output, 'settings-file.html')),
  copyFile(resolve(root, 'src/workflow-runner/workflow-runner.html'), resolve(output, 'workflow-runner.html')),
  writeFile(resolve(output, 'manifest.json'), `${JSON.stringify(extensionManifest, null, 2)}\n`),
  copyFile(resolve(root, 'config.example.json'), resolve(output, 'config.example.json')),
  copyFile(resolve(root, 'src/sidebar/sidebar.html'), resolve(output, 'sidebar.html')),
  copyFile(resolve(root, 'src/sidebar/sidebar.css'), resolve(output, 'sidebar.css')),
  copyFile(resolve(root, 'src/ui/media-candidate.css'), resolve(output, 'media-candidate.css')),
  copyFile(resolve(root, 'src/log-directory/log-directory.html'), resolve(output, 'log-directory.html')),
  copyFile(resolve(root, 'src/log-directory/log-directory.css'), resolve(output, 'log-directory.css')),
  copyFile(resolve(root, 'vendor/taskflow-ui/taskflow-ui.es.js'), resolve(output, 'taskflow-ui.es.js')),
  copyFile(resolve(root, 'vendor/taskflow-ui/version.json'), resolve(output, 'taskflow-ui-version.json')),
  copyFile(resolve(root, 'vendor/taskflow-ui/LICENSE'), resolve(output, 'TASKFLOW-WEBUI-LICENSE')),
  copyFile(resolve(root, 'LICENSE'), resolve(output, 'LICENSE')),
  copyFile(resolve(root, 'NOTICE'), resolve(output, 'NOTICE')),
  copyFile(resolve(root, 'src/assets/icons/jspider-16.png'), resolve(output, 'icons/jspider-16.png')),
  copyFile(resolve(root, 'src/assets/icons/jspider-32.png'), resolve(output, 'icons/jspider-32.png')),
  copyFile(resolve(root, 'src/assets/icons/jspider-48.png'), resolve(output, 'icons/jspider-48.png')),
  copyFile(resolve(root, 'src/assets/icons/jspider.png'), resolve(output, 'icons/jspider.png')),
]);

await copyRatingAssets(root, output);
await copyLocalConfigIfPresent(root, output);

