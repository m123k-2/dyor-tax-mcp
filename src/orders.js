// Optional entry point for a separate, authenticated server. Intentionally not
// imported by the public worker, command line client, plugins or demo deployment.
import {WebStandardStreamableHTTPServerTransport} from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import {z} from 'zod';
import {server} from './worker.js';

const tools=[
  ['create_report_order','Start test checkout for the report already approved in the browser. Confirm the price with the user first.',z.object({}).strict()],
  ['get_report','Get the status or a temporary download link for the approved report. Only share the link with its owner.',z.object({format:z.enum(['pdf','csv'])}).strict()],
];
const reject=status=>new Response(null,{status,headers:{'Cache-Control':'no-store'}});
export default {async fetch(request,env) {
  const url=new URL(request.url);
  if(env.ORDERS_ENABLED!=='true'||!env.ORDERS?.fetch||url.origin!==env.PRIVATE_ORIGIN||
     !/^https:\/\/[a-z0-9.-]+$/.test(env.REPORT_ORIGIN)||url.protocol!=='https:'||url.pathname!=='/mcp'||url.search)return reject(404);
  if(request.method!=='POST'||request.headers.has('origin')||
     !/^application\/json(?:$|;)/i.test(request.headers.get('content-type')||''))return reject(403);
  const authorization=request.headers.get('authorization');
  if(!/^Bearer [A-Za-z0-9_-]{43}$/.test(authorization||''))return reject(401);
  if(env.LIMIT && !(await env.LIMIT.limit({key:request.headers.get('cf-connecting-ip')||'local'})).success)return reject(429);
  const app=server();
  for(const [name,description,inputSchema] of tools) {
    app.registerTool(name,{description,inputSchema,annotations:{
      readOnlyHint:name==='get_report',destructiveHint:false,idempotentHint:true,openWorldHint:true,
    }},async args=>{
      try {
        const response=await env.ORDERS.fetch(new Request(env.REPORT_ORIGIN+'/app/api/mcp',{
          method:'POST',redirect:'manual',headers:{authorization,'content-type':'application/json'},
          body:JSON.stringify({name,...args}),
        }));
        if(!response.ok)throw Error();
        const data=await response.json();
        if(data.checkoutUrl && new URL(data.checkoutUrl).origin!=='https://checkout.stripe.com')throw Error();
        if(data.url && (new URL(data.url).origin!==env.REPORT_ORIGIN || new URL(data.url).pathname!=='/app/api/download'))throw Error();
        const safe=Object.fromEntries(['checkoutUrl','url','expires','amount','currency','status','taxYear','country']
          .filter(k=>Object.hasOwn(data,k)).map(k=>[k,data[k]]));
        return {content:[{type:'text',text:JSON.stringify(safe)}],structuredContent:safe};
      }catch{return {isError:true,content:[{type:'text',text:'Check your approval in the private browser session.'}]};}
    });
  }
  try {
    const transport=new WebStandardStreamableHTTPServerTransport({sessionIdGenerator:undefined,enableJsonResponse:true,maxRequestBodySize:16384});
    await app.connect(transport);
    const response=await transport.handleRequest(request);
    const headers=new Headers(response.headers);
    headers.set('Cache-Control','no-store');headers.set('Referrer-Policy','no-referrer');
    return new Response(response.body,{status:response.status,headers});
  }catch{return reject(400);}
  finally{await app.close();}
}};
