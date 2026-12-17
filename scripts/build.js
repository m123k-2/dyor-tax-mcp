import {build} from 'esbuild';
import {copyFile, mkdir} from 'node:fs/promises';
await mkdir('dist',{recursive:true});
await copyFile('plugins/openai/dyor-tax/assets/icon.svg','dist/favicon.svg');
for(const name of ['index.html','style.css','privacy.html']) await copyFile('web/'+name,'dist/'+name);
await build({entryPoints:['web/app.js'],bundle:true,format:'esm',target:'es2022',minify:true,outfile:'dist/app.js'});
await build({entryPoints:['src/worker.js'],bundle:true,format:'esm',platform:'browser',target:'es2022',conditions:['workerd','worker'],write:false});
