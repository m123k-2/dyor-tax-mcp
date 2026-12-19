import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/orders.js';
import qa from '../src/qa-orders.js';
import demo from '../src/worker.js';
const origin='https://private.example';
const auth='Bearer '+'a'.repeat(43);
const request=(method='tools/list',params={},authorization=auth)=>new Request(origin+'/mcp',{method:'POST',
  headers:{authorization,'content-type':'application/json',accept:'application/json, text/event-stream'},
  body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})});
test('private order tools never register on the public endpoint',async()=>{
  const env={PRIVATE_ORIGIN:origin,REPORT_ORIGIN:'https://reports.example',ORDERS_ENABLED:'true',ORDERS:{
    async fetch(r){
      assert.equal(r.headers.get('authorization'),auth);
      assert.equal(r.redirect,'manual');
      const {name}=await r.json();
      return Response.json(name==='create_report_order'?{checkoutUrl:'https://checkout.stripe.com/c/pay/test',hidden:'private'}:
        {url:'https://reports.example/app/api/download?example',expires:123});
    }}};
  assert.equal((await demo.fetch(request(),env)).status,400);
  assert.equal((await worker.fetch(request(),{})).status,404);
  assert.equal((await worker.fetch(request('tools/list',{},'bad'),env)).status,401);
  const run=async(method,params)=>(await (await worker.fetch(request(method,params),env)).json()).result;
  const names=(await run('tools/list')).tools.map(t=>t.name);
  const qaList=await (await qa.fetch(request(),env)).json();
  assert.deepEqual(qaList.result.tools.map(tool=>tool.name).sort(),['create_report_order','get_report']);
  const qaCall=await (await qa.fetch(request('tools/call',{name:'get_report',arguments:{format:'pdf'}}),env)).json();
  assert.equal(qaCall.result.structuredContent.expires,123);
  assert.ok(names.includes('dyor_get_generic_schema')&&names.includes('create_report_order')&&names.includes('get_report'));
  const checkout=await run('tools/call',{name:'create_report_order',arguments:{}});
  assert.equal(checkout.structuredContent.checkoutUrl,'https://checkout.stripe.com/c/pay/test');
  assert.equal(checkout.structuredContent.hidden,undefined);
  assert.equal((await run('tools/call',{name:'get_report',arguments:{format:'pdf'}})).structuredContent.expires,123);
  assert.equal((await run('tools/call',{name:'get_report',arguments:{format:'pdf',portfolio:'other'}})).isError,true);
  env.ORDERS.fetch=async()=>Response.redirect('https://elsewhere.example/',307);
  assert.equal((await run('tools/call',{name:'get_report',arguments:{format:'csv'}})).isError,true);
});
