import {build} from 'esbuild';
import {cp,mkdir,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';

const root=fileURLToPath(new URL('../',import.meta.url));
const out=join(root,'dist');
await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});
for(const name of ['game.js','game.css','src'])await cp(join(root,name),join(out,name),{recursive:true});
await build({
  entryPoints:[join(root,'connection','pages-worker.mjs')],
  outfile:join(out,'_worker.js'),
  bundle:true,
  format:'esm',
  platform:'browser',
  target:'es2022',
  external:['node:*'],
  legalComments:'inline',
  minify:true,
  logLevel:'info'
});
console.log('Webnite Pages output ready: dist/');
