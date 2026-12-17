import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';

const read=path=>readFileSync(path,'utf8');
const readJson=path=>JSON.parse(read(path));
test('Claude receives only its own package, shared content and documentation',()=>{
  const listing=readJson('.claude-plugin/marketplace.json').plugins[0];
  const base=listing.source;
  const manifest=readJson(join(base,'.claude-plugin/plugin.json'));
  assert.equal(listing.version,manifest.version);
  assert.equal(listing.name,manifest.name);
  const files=readdirSync(base,{recursive:true,withFileTypes:true})
    .filter(f=>!f.isDirectory()).map(f=>join(f.parentPath,f.name).slice(join(base).length+1));
  assert.deepEqual(files.sort(),[
    '.claude-plugin/icon.png','.claude-plugin/plugin.json','.mcp.json','LICENSE','README.md','skills/crypto-tax/SKILL.md'
  ]);
  assert.doesNotMatch(read(join(base,'README.md')), /\/plugin install|\.codex-plugin|\.mcp\.json/);
});
test('Both marketplace entries share the same skill, MIT terms and public endpoint',()=>{
  const claude=readJson('.claude-plugin/marketplace.json').plugins[0].source;
  const openai=readJson('.agents/plugins/marketplace.json').plugins[0].source.path;
  assert.notEqual(claude,openai);
  for(const name of ['skills/crypto-tax/SKILL.md','.mcp.json','LICENSE']){
    assert.equal(read(join(claude,name)),read(join(openai,name)));
  }
  for(const name of ['.codex-plugin/plugin.json','plugin.json']){
    const m=readJson(join(openai,name));
    assert.equal(m.name,'dyor-tax');
    assert.equal(m.license,'MIT');
  }
  for(const [name,type] of [['.mcp.json','http'],['mcp.json','streamable-http']]){
    assert.deepEqual(readJson(join(openai,name)).mcpServers,{'dyor-tax':{type,url:'https://mcp.dyor.tax/mcp'}});
  }
});

test('OpenAI ZIP and Codex both describe the same Finance plugin for review',()=>{
  const listing=readJson('.agents/plugins/marketplace.json').plugins[0];
  const base=listing.source.path;
  const cli=readJson(join(base,'.codex-plugin/plugin.json'));
  const zip=readJson(join(base,'plugin.json'));
  const ext=zip.extensions['com.openai'];
  assert.equal(cli.version,zip.version);
  assert.deepEqual(cli.interface,ext.interface);
  assert.equal(listing.category,ext.interface.category);
  assert.equal(listing.category,'Finance');
  assert.equal(ext.review.commerce,false);
  assert.equal(ext.review.test_cases.positive.length,5);
  assert.equal(ext.review.test_cases.negative.length,3);
  assert.match(ext.review.demo_recording_url,/^https:\/\//);
});
