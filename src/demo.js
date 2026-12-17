export const sandbox='https://dyor-tax-mcp-sandbox.twilight-forest-8a22.workers.dev';
export async function preview(price,send=fetch) {
  if(!Number.isInteger(price)||price<100||price>5000)throw Error();
  const response=await send(sandbox+'/mcp',{method:'POST',redirect:'manual',signal:AbortSignal.timeout(25000),
    headers:{'content-type':'application/json','accept':'application/json, text/event-stream'},
    body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',
      params:{name:'dyor_calculate_test_report',arguments:{salePriceEur:price}}})});
  if(!response.ok) throw Error(String(response.status));
  const data=(await response.json()).result?.structuredContent, s=data?.summary;
  if(data?.synthetic!==true || data.engine!=='railway-staging'|| s?.salePriceEur!==price ||
    s.country!=='ES'||s.taxYear!==2025||s.currency!=='EUR'||s.filingReady!==false||
    s.transactions!==2||s.basis!==1000||s.netGains!==price-1000||s.income!==18)throw Error();
  const base=sandbox+'/staging/'+price;
  return {synthetic:true,country:'ES',period:2025,currency:'EUR',salePriceEur:price,basis:s.basis,
    netGains:s.netGains,income:s.income,periodEvents:s.transactions,filingReady:false,
    review:'Check year-end custody separately. No filing obligation can be inferred from this sample.',
    downloads:{input:base+'-input.csv',pdf:base+'.pdf',csv:base+'.csv'}};
}
