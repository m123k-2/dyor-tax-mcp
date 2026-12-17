export const uri='ui://dyor-tax/sample-v1.html';
export const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>DYOR.tax example</title>'+
  '<style>:root{color-scheme:light dark;color:#142824;background:#ffffff}@media(prefers-color-scheme:dark){:root{color:#e9faf4;background:#121c20}}body{font:15px system-ui;padding:14px}small{font-weight:bold;letter-spacing:.08em}h2{font-size:24px;margin:12px 0}dl{display:grid;grid-template-columns:1fr auto;gap:8px}dd{font-variant-numeric:tabular-nums}p{line-height:1.55}</style>'+
  '<small>DYOR.TAX · SYNTHETIC EXAMPLE</small><h2>Spain · 2025</h2><p id="wait">Waiting for the example…</p>'+
  '<section hidden><dl><dt>ETH sale</dt><dd></dd><dt>Acquisition cost</dt><dd></dd><dt>Net gain or loss</dt><dd></dd><dt>Staking income</dt><dd></dd></dl>'+
  '<details><summary>What to check</summary><p>Confirm year-end custody separately. The purchase occurred in a prior year. The gain and income are separate amounts. This sample does not establish tax due.</p></details></section>'+
  '<script>function send(method,params,id){parent.postMessage({jsonrpc:"2.0",method,params,id},"*")}'+
  'addEventListener("message",e=>{if(e.source!==parent)return;const msg=e.data;if(msg?.id===1&&msg.result)send("ui/notifications/initialized",{});'+
  'if(msg?.method!=="ui/notifications/tool-result")return;const r=msg.params?.structuredContent;if(r?.synthetic!==true||r.country!=="ES"||r.period!==2025)return;'+
  'const vals=[r.salePriceEur,r.basis,r.netGains,r.income];if(!vals.every(Number.isFinite))return;document.querySelectorAll("dd").forEach((el,i)=>el.textContent=new Intl.NumberFormat("en",{style:"currency",currency:"EUR"}).format(vals[i]));document.querySelector("section").hidden=false;document.getElementById("wait").hidden=true});'+
  'send("ui/initialize",{appInfo:{name:"DYOR.tax example",version:"0.1.0"},appCapabilities:{},protocolVersion:"2026-01-26"},1)</script></html>';
