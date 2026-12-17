import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,statSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import {inspect,summary,canSave,manualLayout,mapColumns} from '../src/check.js';
import {preview} from '../src/demo.js';
import worker from '../src/worker.js';
import {uri,html} from '../src/widget.js';

const cb='Timestamp;Transaction_Type;Asset;Quantity Transacted;Price Currency;Notes\n2025-01-21 10:00:00 UTC;Buy;ETH;1e-4;EUR;"multi\nline"\n';
const bn='User ID,Time (UTC),Account,Operation,Coin,Change,Remark\n1,2025-01-21 10:00:00,Spot,Transaction Buy,ETH,2,\n';
const generic='timestamp,type,asset,quantity,value,currency,fee\n2025-01-01T10:00:00Z,buy,BTC,1,100,EUR,1';
test('Local repair preserves every parsed field and record, including quoted newlines',()=>{
  for(const sample of [cb,bn]){
    const file=inspect('\uFEFF'+sample.replaceAll('\n','\r\n'));
    assert.equal(file.repaired,true);
    assert.deepEqual(inspect(file.csvText).rows,file.rows);
    assert.equal(inspect(file.csvText).repaired,false);
    assert.deepEqual(summary(file).yearsUTC,[2025]);
    assert.doesNotMatch(JSON.stringify(summary(file)),/multi|ETH|Buy/);
  }
  assert.ok(inspect(cb.replace('Buy','Convert').replace('"multi\nline"','')).issues.length);
  assert.equal(inspect(generic).issues.length,0);
  assert.equal(inspect(generic.replace('buy','swap')).issues[0].code,'UNSUPPORTED_TYPE');
  assert.equal(inspect('Day,Type,Event,Value\n1,2,3,4'),null);
});
test('Unknown, malformed or unsafe cells never silently become a spreadsheet copy',()=>{
  assert.throws(()=>inspect(cb.replace('Notes','Asset')),/DUPLICATE_HEADER/);
  assert.throws(()=>inspect(bn.replace('Remark','Time')),/DUPLICATE_HEADER/);
  assert.throws(()=>inspect(cb.replace('line"','line')),/INVALID_CSV/);
  assert.throws(()=>inspect('0;2024-01-01;hidden;trade\n'+cb),/CHECK_PREAMBLE/);
  for(const sample of [cb.replace('01-21','02-31'),bn.replace('2,','0,'),bn.replace('2,','2,1,'),cb.replace('multi',' =CMD'),bn.replace('ETH','+FORMULA')])
    assert.equal(canSave(inspect(sample)),false);
  assert.throws(()=>inspect('a'.repeat(5*1024*1024+1)),/CHECK_FILE_SIZE/);
  const many=inspect(bn+bn.split('\n')[1].replace('ETH','').concat('\n').repeat(123));
  assert.equal(summary(many).needsReview,123);
});
test('CLI makes a new restricted file and refuses to overwrite',t=>{
  const dir=mkdtempSync(join(tmpdir(),'dyor-synthetic-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const from=join(dir,'example.csv'),to=join(dir,'fixed.csv');
  writeFileSync(from,cb);
  const run=()=>spawnSync(process.execPath,['cli.js',from,'--save',to],{encoding:'utf8'});
  const first=run();
  assert.equal(first.status,0);
  assert.doesNotMatch(first.stdout,/ETH|example\.csv/);
  assert.equal(statSync(to).mode&0o077,0);
  assert.equal(readFileSync(to,'utf8'),inspect(cb).csvText);
  assert.equal(run().status,1);
  assert.equal(readFileSync(from,'utf8'),cb);
});
const url='https://mcp.dyor.tax/mcp';
const send=(url,options)=>worker.fetch(new Request(url,options),{});
test('MCP client can discover tools, read a widget, and validate numbers only',async t=>{
  const client=new Client({name:'qa',version:'1'});
  t.after(()=>client.close());
  await client.connect(new StreamableHTTPClientTransport(new URL(url),{fetch:send}));
  const list=(await client.listTools()).tools;
  assert.equal(list.length,8);
  assert.ok(list.every(t=>t.annotations.readOnlyHint && !t.annotations.destructiveHint && t.inputSchema.additionalProperties===false));
  const call=async(name,args)=>(await client.callTool({name:'dyor_'+name,arguments:args})).structuredContent;
  assert.equal((await call('get_generic_schema',{country:'ES'})).currency,'EUR');
  assert.equal((await call('get_tax_rules',{country:'UK',year:2025})).authority,'HMRC');
  assert.match((await call('get_export_guide',{exchange:'binance'})).guide,/binance\.com/);
  assert.equal((await call('detect_and_validate_csv',{})).maxMiB,5);
  assert.ok((await call('explain_flag',{flag:'unpaired_fee'})).check);
  assert.ok((await call('explain_treatment',{country:'US',year:2025,event:'sale'})).source);
  const args={width:7,timestamp:1,type:2,asset:3,quantity:4,value:5,currency:6,fee:7};
  assert.ok((await call('validate_mapping',args)).valid);
  for(const fee of [6,8])assert.equal((await call('validate_mapping',{...args,fee})).valid,false);
  assert.match((await client.readResource({uri})).contents[0].text,/SYNTHETIC/);
});
test('Untrusted fields and uploads are rejected before reaching the demo',async()=>{
  for(const args of [{salePriceEur:1500,csv:'secret'},{salePriceEur:'secret'},{salePriceEur:0},{wallet:'secret'}]){
    const r=await send(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({
      jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'dyor_preview_report',arguments:args}})});
    assert.equal(r.headers.get('cache-control'),'no-store');
    const data=await r.json();
    assert.equal(data.error.code,-32602);
    assert.doesNotMatch(JSON.stringify(data),/secret|wallet|salePrice/);
  }
  assert.equal((await send(url,{method:'POST',headers:{origin:'https://invalid.example'}})).status,403);
  assert.equal((await send(url,{method:'POST',body:cb})).status,415);
  assert.equal((await send(url,{method:'POST',headers:{'content-type':'application/json'},body:'1'.repeat(16385)})).status,400);
  assert.equal((await send('https://mcp.dyor.tax/upload',{method:'POST'})).status,405);
});
test('Upstream example is verified, limited and cannot inject a download domain',async()=>{
  const send=async(url,init)=>{
    assert.equal(init.redirect,'manual');
    assert.deepEqual(JSON.parse(init.body).params.arguments,{salePriceEur:1500});
    return Response.json({result:{structuredContent:{synthetic:true,engine:'railway-staging',summary:{
      country:'ES',taxYear:2025,currency:'EUR',salePriceEur:1500,transactions:2,basis:1000,netGains:500,income:18,
      filingReady:false},downloads:{pdf:'https://invalid.example'}}}});
  };
  assert.doesNotMatch(JSON.stringify(await preview(1500,send)),/invalid\.example/);
  await assert.rejects(preview(1500,async()=>Response.json({})));
  for(const status of [429,302])await assert.rejects(preview(1500,async()=>new Response(null,{status})));
});

test('Manual mappings preserve all records and block bad columns, rows, currencies and native overrides',()=>{
  const text='event;date;token;units;gross;ccy;cost;memo\nbuy;2025-01-01T10:00:00Z;BTC;1;100;EUR;1;"a\nb"';
  const map=[2,1,3,4,5,6,7];
  const table=manualLayout(text);
  const fixed=mapColumns(table,map);
  assert.equal(fixed.csvText,generic);
  assert.equal(fixed.omittedColumns,1);
  assert.throws(()=>manualLayout(cb),/AMBIGUOUS_CSV/);
  assert.throws(()=>manualLayout(text+'\n;;;;;;'),/UNKNOWN_CSV/);
  for(const seq of [[1,1,3,4,5,6,7],map.slice(1),map.concat(8),[2,1,3,4,5,6,9]])
    assert.throws(()=>mapColumns(table,seq),/CHECK_MAPPING/);
  assert.equal(mapColumns(manualLayout(text.replace('buy','swap')),map).issues[0].code,'UNSUPPORTED_TYPE');
  assert.equal(inspect(generic+'\n,,,,,,').issues[0].code,'CHECK_TIME');
  assert.equal(inspect(generic+'\n2025-01-02T10:00:00Z,buy,BTC,1,100,USD,1').issues[0].code,'CHECK_CURRENCY');
});

test('The sample sets its own foreground and background on both light and dark hosts',()=>{
  const colors=[...html.matchAll(/:root\{[^}]*?color:#([\da-f]{6});background:#([\da-f]{6})\}/gi)];
  assert.equal(colors.length,2);
  assert.match(html,/@media\(prefers-color-scheme:dark\)\{:root/);
  const luminance=hex=>hex.match(/../g).reduce((sum,pair,i)=>{
    const c=parseInt(pair,16)/255;
    return sum+[0.2126,0.7152,0.0722][i]*(c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4);
  },0);
  for(const [,fg,bg] of colors){
    const l1=luminance(fg),l2=luminance(bg);
    assert.ok((Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05)>=4.5);
  }
});

test('OpenAI ownership proof is isolated from MCP Registry and only served on the deployment origin',async()=>{
  const domain='https://mcp.dyor.tax';
  const path='/.well-known/openai-apps-challenge';
  const token='abc_123-X'.repeat(5);
  const registry='R'.repeat(43)+'=';
  const env={OPENAI_APPS_CHALLENGE:token,REGISTRY_PUBLIC_KEY:registry};
  const get=(href,method='GET',bindings=env)=>worker.fetch(new Request(href,{method}),bindings);
  const proof=await get(domain+path);
  assert.equal(proof.status,200);
  assert.match(proof.headers.get('content-type'),/^text\/plain/);
  assert.equal(proof.headers.get('cache-control'),'no-store');
  assert.equal(await proof.text(),token);
  assert.equal(await (await get(domain+path,'HEAD')).text(),'');
  assert.equal((await get(domain+path,'POST')).status,405);
  for(const bad of [{},{OPENAI_APPS_CHALLENGE:token+'\n'},{OPENAI_APPS_CHALLENGE:'x'}])
    assert.equal((await get(domain+path,'GET',bad)).status,404);
  for(const href of [domain+path+'/', 'http://mcp.dyor.tax'+path, 'https://example.org'+path])
    assert.equal((await get(href)).status,404);
  assert.equal(await (await get(domain+'/.well-known/mcp-registry-auth')).text(),'v=MCPv1; k=ed25519; p='+registry);
});
