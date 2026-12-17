import {mkdir,readFile,writeFile,copyFile,mkdtemp,rm} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';

// The portable schema forbids extra server keys. Add OpenAI's required per-server
// auth metadata only to the OpenAI submission archive.
const plugin=resolve('plugins/openai/dyor-tax');
const target=resolve('dyor-tax-openai.zip');
const temp=await mkdtemp(join(tmpdir(),'dyor-plugin-'));
try{
  for(const name of ['plugin.json','LICENSE','assets/icon.svg','skills/crypto-tax/SKILL.md']){
    await mkdir(resolve(temp,name,'..'),{recursive:true});
    await copyFile(join(plugin,name),join(temp,name));
  }
  const mcp=JSON.parse(await readFile(join(plugin,'mcp.json'),'utf8'));
  mcp.mcpServers['dyor-tax'].extensions={'com.openai':{auth:{type:'none'}}};
  await writeFile(join(temp,'mcp.json'),JSON.stringify(mcp,null,2));
  execFileSync('zip',['-q','-X','-r','plugin.zip','plugin.json','LICENSE','mcp.json','assets','skills'],{cwd:temp});
  await copyFile(join(temp,'plugin.zip'),target);
}finally{await rm(temp,{recursive:true,force:true})}
