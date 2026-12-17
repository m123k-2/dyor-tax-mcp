import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import assert from 'node:assert/strict';
const endpoint=new URL(process.argv[2]||'https://mcp.dyor.tax/mcp');
const client=new Client({name:'dyor-check',version:'1.0'});
try{
  await client.connect(new StreamableHTTPClientTransport(endpoint));
  const {tools}=await client.listTools();
  assert.equal(tools.length,8);
  const resources=await client.listResources();
  assert.equal(resources.resources.length,1);
  console.log('Connected',endpoint.hostname,tools.length,'tools,',resources.resources.length,'resource');
  const ref=await client.callTool({name:'dyor_get_tax_rules',arguments:{country:'UK',year:2025}});
  assert.equal(ref.structuredContent.authority,'HMRC');
  const demo=await client.callTool({name:'dyor_preview_report',arguments:{salePriceEur:2400}});
  assert.equal(demo.structuredContent?.netGains,1400);
  assert.equal(demo.structuredContent.income,18);
  for(const [kind,url] of Object.entries(demo.structuredContent.downloads)){
    const r=await fetch(url,{redirect:'error'});
    assert.ok(r.ok);
    const bytes=Buffer.from(await r.arrayBuffer());
    if(kind==='pdf')assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
    else assert.match(bytes.toString(),kind==='input'?/Transaction Type/:/1400\.00/);
    console.log('Verified',kind,bytes.length,'bytes');
  }
}finally{await client.close()}
