import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {WebStandardStreamableHTTPServerTransport} from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import {z} from 'zod';
import {references} from './sources.js';
import {guides,flags} from './guides.js';
import {preview} from './demo.js';
import {html,uri} from './widget.js';

const origin='https://mcp.dyor.tax';
const fields=['timestamp','type','asset','quantity','value','currency','fee'];
const types=['buy','sell','staking_reward','lending_interest','airdrop'];
const scope='For record preparation. Verify the applicable tax year with the authority. No personal advice, filing or tax due determination.';
const country=z.enum(Object.keys(references));
const year=z.number().int().min(2024).max(2026);
const column=z.number().int().min(1).max(128);
const treatments={
  sale:'Match the disposal to acquisition and fee records. Keep sale proceeds and acquisition cost separate.',
  swap:'Preserve both assets, quantities, timestamp, values and fees. A single generic sale cannot represent both sides.',
  reward:'Keep the acquisition time, asset, quantity, valuation and any subsequent disposal separately. Confirm the local income treatment.',
  transfer:'Reconcile both accounts, ownership and network fees before classifying a movement between wallets.'
};
const definitions=[
  ['dyor_get_tax_rules','Find official crypto tax guidance','Returns a tax authority link and topic for a selected country and period-ending year. Rates, deadlines and personal liability are outside its scope.',
    {country,year},({country,year})=>({country,year,...references[country],yearSpecificRulesVerified:false,scope})],
  ['dyor_get_export_guide','Prepare an exchange export','Returns instructions for exporting Coinbase or Binance transaction history and the columns needed for a local CSV check.',
    {exchange:z.enum(['coinbase','binance'])},({exchange})=>guides[exchange]],
  ['dyor_detect_and_validate_csv','Open the local CSV checker','Returns a browser link for local checks of Coinbase, Binance or generic CSV files. The check runs on the device. The connector receives no files, cells or results.',
    {},()=>({checker:origin+'/',maxMiB:5,action:'Open the link yourself and choose one UTF-8 CSV. The file stays in your browser. A format check does not verify tax calculation or coverage.'})],
  ['dyor_get_generic_schema','Read the generic CSV format','Lists the seven required fields for simple transactions in the generic ES or US CSV format.',
    {country:z.enum(['ES','US'])},({country})=>({fields,types,currency:references[country].currency,
      timestamp:'UTC, for example 2025-01-21T12:00:00Z',values:'Positive quantity, gross value before fees, nonnegative fee in reporting currency. Zero fee for income. Dot decimals.',
      limits:'No swaps, transfers, derivatives or implicit currency conversion. Check values locally.'})],
  ['dyor_validate_mapping','Check column positions','Checks seven one-based column numbers for uniqueness and range against the file width. Inputs are positions only. Field meanings and cell values remain unchecked.',
    {width:column,...Object.fromEntries(fields.map(f=>[f,column]))},args=>{
      const positions=fields.map(k=>args[k]);
      return {valid:new Set(positions).size===fields.length&&positions.every(n=>n<=args.width),
        check:'Select seven distinct positions in range. Verify the gross value, currency and fee meanings yourself.'};
    }],
  ['dyor_explain_flag','Investigate a review flag','Returns a checklist for one selected review reason without reading transaction details.',
    {flag:z.enum(Object.keys(flags))},({flag})=>({flag,check:flags[flag]})],
  ['dyor_explain_treatment','Check records for an event','Returns a record checklist and a tax authority link for a transaction category. The checklist does not determine tax classification.',
    {country,year,event:z.enum(Object.keys(treatments))},({country,year,event})=>({event,year,country,
      records:treatments[event],source:references[country].url,scope})],
  ['dyor_preview_report','Preview a synthetic ETH sale','Runs a synthetic Spain 2025 example through the DYOR.tax demo engine at a hypothetical whole-euro sale price for one ETH. The result separates gain and income. No personal data is required.',
    {salePriceEur:z.number().int().min(100).max(5000)},({salePriceEur})=>preview(salePriceEur)]
].map(([name,title,description,shape,run])=>({name,title,description,schema:z.object(shape).strict(),run}));
const demoName='dyor_preview_report';
export function server() {
  const app=new McpServer({name:'dyor-tax-tools',version:'0.1.0',title:'DYOR.tax Tools'});
  app.registerResource('Synthetic ETH example',uri,{mimeType:'text/html;profile=mcp-app'},async()=>({
    contents:[{uri,mimeType:'text/html;profile=mcp-app',text:html,
      _meta:{ui:{prefersBorder:true,csp:{connectDomains:[],resourceDomains:[]},domain:origin}}}]
  }));
  for(const tool of definitions) {
    const {name,title,description,schema}=tool;
    app.registerTool(name,{title,description,inputSchema:schema,
      annotations:{title,readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:name===demoName},
      _meta:{securitySchemes:[{type:'noauth'}],...name===demoName?{ui:{resourceUri:uri}}:{}}},
      async args=>{
        try{
          const data=await tool.run(args);
          return {structuredContent:data,content:[{type:'text',text:JSON.stringify(data)}]};
        }catch{
          return {isError:true,content:[{type:'text',text:'Sample calculation unavailable. Retry later. No result was verified.'}]};
        }
      });
  }
  return app;
}
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
  'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'",
  'Permissions-Policy':'camera=(), microphone=(), geolocation=()'};
const reply=(status,body=null,more={})=>new Response(body,{status,headers:{...headers,...more}});
function wrap(res) {
  const h=new Headers(res.headers);
  for(const [k,v] of Object.entries(headers))h.set(k,v);
  return new Response(res.body,{status:res.status,headers:h});
}
const limit=16384;
async function input(req) {
  if(!req.body || Number(req.headers.get('content-length'))>limit)throw Error();
  const reader=req.body.getReader(),bytes=new Uint8Array(limit);
  let length=0;
  while(true) {
    const {done,value}=await reader.read();
    if(done)break;
    if(length+value.length>limit){void reader.cancel();throw Error()}
    bytes.set(value,length); length+=value.length;
  }
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,length)));
}
const origins=new Set([origin,'https://chatgpt.com','https://claude.ai','https://chat.openai.com']);
async function rpc(req,env) {
  if(req.method!=='POST')return reply(405,null,{Allow:'POST'});
  if(req.headers.has('origin')&&!origins.has(req.headers.get('origin')))return reply(403);
  if(!/^application\/json(?:$|;)/i.test(req.headers.get('content-type')||''))return reply(415);
  if(req.headers.has('authorization'))return reply(400);
  const ip=req.headers.get('cf-connecting-ip')||'local';
  if(env.LIMIT && !(await env.LIMIT.limit({key:ip})).success)return reply(429,null,{'Retry-After':'60'});
  let data;
  try{ data=await input(req) } catch {return reply(400)}
  if(data?.jsonrpc!=='2.0'||typeof data.method!=='string') return reply(400);
  const fail=(code,message)=>reply(200,JSON.stringify({jsonrpc:'2.0',id:data.id??null,error:{code,message}}),{'Content-Type':'application/json'});
  if(data.method==='tools/call'){
    const tool=definitions.find(t=>t.name===data.params?.name);
    if(!tool||!tool.schema.safeParse(data.params.arguments??{}).success)
      return fail(-32602,'Use only the documented fields. Keep personal files, accounts and keys out of tool calls.');
    if(tool.name===demoName && env.DEMO_LIMIT && !(await env.DEMO_LIMIT.limit({key:ip})).success)
      return reply(429,null,{'Retry-After':'60'});
  }else if(data.method==='resources/read'){
    if(data.params?.uri!==uri)return fail(-32002,'Unknown example resource.');
  }else if(!['ping','initialize','notifications/initialized','notifications/cancelled','tools/list','resources/list','resources/templates/list'].includes(data.method)){
    return fail(-32601,'Method unavailable.');
  }
  const mcp=server();
  try{
    const transport=new WebStandardStreamableHTTPServerTransport({sessionIdGenerator:undefined,enableJsonResponse:true,maxRequestBodySize:limit});
    await mcp.connect(transport);
    return wrap(await transport.handleRequest(req,{parsedBody:data}));
  }finally{await mcp.close()}
}
export default {async fetch(req,env) {
  try {
    const url=new URL(req.url);
    if(url.pathname==='/mcp')return await rpc(req,env);
    if(!['GET','HEAD'].includes(req.method))return reply(405);
    if(url.pathname==='/health')return reply(200,'ok',{'Content-Type':'text/plain'});
    // Publish only the configured ownership proof at its exact HTTPS origin.
    if(url.pathname==='/.well-known/openai-apps-challenge'){
      const token=env.OPENAI_APPS_CHALLENGE;
      if(url.origin!==origin || typeof token!=='string' || !/^[A-Za-z0-9_-]{32,128}$/.test(token))return reply(404);
      return reply(200,req.method==='HEAD'?null:token,{'Content-Type':'text/plain; charset=utf-8'});
    }
    if(url.pathname==='/.well-known/mcp-registry-auth' && /^[A-Za-z0-9+/]{43}=$/.test(env.REGISTRY_PUBLIC_KEY||''))
      return reply(200,'v=MCPv1; k=ed25519; p='+env.REGISTRY_PUBLIC_KEY,{'Content-Type':'text/plain'});
    const path=new Map([['/','/index.html'],['/privacy','/privacy.html'],['/app.js','/app.js'],['/style.css','/style.css'],['/favicon.svg','/favicon.svg']]).get(url.pathname);
    if(!path)return reply(404);
    return wrap(await env.ASSETS.fetch(new Request(url.origin+path,{method:req.method})));
  }catch{return reply(503)}
}};
