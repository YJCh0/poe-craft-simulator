// Copies ../site into the app and packages it with @electron/packager.
//   node build.mjs --copy-only            just refresh desktop/site (used by `npm start`)
//   node build.mjs --platform=win32 --arch=x64
import { cpSync, rmSync, readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const arg = k => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').split('=')[1];
rmSync(join(here, 'site'), { recursive: true, force: true });
cpSync(join(here, '..', 'site'), join(here, 'site'), { recursive: true });
if (process.argv.includes('--copy-only')) process.exit(0);

const { packager } = await import('@electron/packager');
const electronVersion = JSON.parse(readFileSync(join(here, 'node_modules/electron/package.json'))).version;
const platform = arg('platform') || process.platform, arch = arg('arch') || process.arch;
const [out] = await packager({
  dir: here, name: 'PoE Crafting Simulator', platform, arch, electronVersion,
  out: join(here, 'out'), overwrite: true, asar: true, prune: true,
  ignore: [/^\/out($|\/)/, /^\/build\.mjs$/, /^\/node_modules($|\/)/, /^\/package-lock\.json$/],
  appCopyright: 'Fan-made, not affiliated with Grinding Gear Games',
});
// keep only English and Korean UI locales to cut ~40 MB
const loc = join(out, 'locales');
try { for (const f of readdirSync(loc)) if (!['en-US.pak', 'ko.pak'].includes(f)) rmSync(join(loc, f)); } catch (e) {}
console.log('Built', out);
