import {inspect,summary,canSave,CheckError,manualLayout,mapColumns,generic} from '../src/check.js';

const get=id=>document.getElementById(id);
const input=get('file'), output=get('output'), save=get('save');
let url,revision=0;
const messages={
  REPORT_NOT_HISTORY:'This looks like a calculated tax report. Use the original transaction history from the exchange. Reimporting a report can double-count sales or omit purchases.',
  PRO_LEDGER:'This looks like a Coinbase Pro account or fills export. Keep the original and use a Coinbase Pro importer. A simple column mapping can lose fills or fees.',
  DETAILED_STATEMENT:'This detailed statement contains multiple asset legs. Use the matching detailed statement importer. For Binance international, choose Transaction History with UTC time, operation, coin and change.',
  CHECK_MAPPING:'Use seven distinct columns, one per field.',
  UNKNOWN_CSV:'Unknown layout. Keep the original file and check the export guide.',
  EMPTY_CSV:'This file contains no data records.',
  CHECK_FILE_SIZE:'Choose one CSV up to 5 MiB.',
  INVALID_CSV:'Check encoding, separators and quotation marks. Use UTF-8.',
  AMBIGUOUS_CSV:'More than one layout matched. Export a single history.',
  CHECK_PREAMBLE:'A possible table precedes the header. Check for missing rows.',
  DUPLICATE_HEADER:'Check for missing, repeated or conflicting column names.',
  CHECK_TIME:'Check the timestamp and UTC format.',
  CHECK_QUANTITY:'Check decimal notation and nonzero quantity.',
  CHECK_CURRENCY:'Check the price currency or generic reporting currency.',
  CHECK_FEES:'Check fees and their currency.',
  CHECK_CONVERT:'The conversion needs both assets in the original Notes field.',
  ROW_WIDTH:'The column count differs from the header.',
  MISSING_FIELD:'Check the asset and transaction type.',
  DUPLICATE_ROW:'Possible duplicate. Compare against the original export.',
  UNSUPPORTED_TYPE:'This event cannot be represented in the generic format.',
  CHECK_NUMBER:'Use positive gross values and quantities, with a nonnegative fee.'
};
function clear(){
  revision++;
  get('fields').replaceChildren();
  get('mapping').hidden=true;
  get('map').onclick=null;
  if(url)URL.revokeObjectURL(url);
  url=undefined;
  output.hidden=true;
  get('issues').replaceChildren();
  save.hidden=true;
  save.removeAttribute('href');
  get('notice').textContent='';
}
function render(table){
    if(url)URL.revokeObjectURL(url);
    save.hidden=true;
    save.removeAttribute('href');
    get('issues').replaceChildren();
    const result=summary(table);
    get('label').textContent=({coinbase:'Coinbase',binance:'Binance',generic:'Generic'})[table.source]+' · '+(result.yearsUTC.join(', ')||'Check dates');
    get('rows').textContent=result.records.toLocaleString('en');
    get('changed').textContent=result.renamedColumns;
    get('review').textContent=result.needsReview.toLocaleString('en');
    get('notice').textContent=result.needsReview?'Check the flagged records before continuing.':
      'Format check complete. Verify operations, prices, duplicates and cost basis in the report.';
    output.hidden=false;
    const list=get('issues');
    if(result.needsReview) {
      for(const item of result.issues.slice(0,100)){
        const li=document.createElement('li');
        li.textContent='Record '+item.record+' · '+messages[item.code];
        list.append(li);
      }
      if(result.needsReview>100)list.append('Showing the first 100 flagged records. The total includes all of them.');
    } else if(result.reformatted && canSave(table)) {
      url=URL.createObjectURL(new Blob([table.csvText],{type:'text/csv;charset=utf-8'}));
      save.href=url; save.hidden=false;
    } else if(result.reformatted) {
      list.append('A field could be interpreted as a spreadsheet formula. Saving is disabled.');
    }
}
function presentMap(table){
  get('notice').textContent='No native match. Confirm the meaning of each column yourself.';
  const names=['Timestamp (UTC)','Type','Asset','Quantity','Gross value','Currency','Fee'];
  const selects=generic.map((_,i)=>{
    const label=document.createElement('label');
    label.textContent=names[i];
    const select=document.createElement('select');
    select.append(new Option('Choose a column',''));
    table.headers.forEach((name,j)=>select.append(new Option((j+1)+' · '+name,String(j+1))));
    label.append(select);
    get('fields').append(label);
    return select;
  });
  const reset=()=>{
    if(url)URL.revokeObjectURL(url);
    save.hidden=true;
    save.removeAttribute('href');
    output.hidden=true;
    const ids=selects.map(el=>Number(el.value)).filter(Boolean);
    const unique=new Set(ids);
    get('omitted').textContent=table.rows.length+' records. The new copy contains only the seven selected columns. '+
      (table.headers.length-7)+' other columns will be left out. Keep the original file.';
    get('notice').textContent=unique.size<ids.length?messages.CHECK_MAPPING:'Verify column meanings against the original export.';
    get('map').disabled=unique.size!==7;
  };
  selects.forEach(el=>el.onchange=reset);
  reset();
  get('map').onclick=()=>{
    try{render(mapColumns(table,selects.map(el=>Number(el.value))));output.scrollIntoView({block:'nearest'});}
    catch(e){get('notice').textContent=messages[e.message]||messages.INVALID_CSV;}
  };
  get('mapping').hidden=false;
  selects[0].focus();
}
get('cancel').onclick=()=>{clear();input.focus()};
async function check(file){
  clear();
  const current=revision;
  get('notice').textContent='Checking in this tab…';
  try {
    if(!file || file.size>5*1024*1024 || !/\.csv$/i.test(file.name))throw new CheckError('CHECK_FILE_SIZE');
    const buffer=await file.arrayBuffer();
    if(current!==revision)return;
    const text=new TextDecoder('utf-8',{fatal:true}).decode(buffer);
    const table=inspect(text);
    if(!table)return presentMap(manualLayout(text));
    render(table);
  }catch(e){
    if(current===revision)get('notice').textContent=messages[e.message]||messages.INVALID_CSV;
  }finally{if(current===revision)input.value='';}
}
input.onchange=()=>check(input.files[0]);
get('reset').onclick=()=>{clear();input.value='';input.focus()};
get('sample').onclick=()=>check(new File([
  'User ID;Time (UTC);Account;Operation;Coin;Change;Remark\n1;2025-01-02 10:00:00;Spot;Transaction Buy;ETH;1;\n1;2025-01-02 10:00:00;Spot;Transaction Spend;EUR;-1000;\n1;2025-01-02 10:00:00;Spot;Transaction Fee;EUR;-4;'
],'example.csv'));
const commands={
  Codex:'codex mcp add dyor-tax --url https://mcp.dyor.tax/mcp',
  'Claude Code':'claude mcp add --transport http dyor-tax https://mcp.dyor.tax/mcp',
  ChatGPT:'https://mcp.dyor.tax/mcp',
  Claude:'https://mcp.dyor.tax/mcp',
};
for(const button of document.querySelectorAll('[data-client]'))button.onclick=()=>{
  for(const tab of document.querySelectorAll('[data-client]'))tab.setAttribute('aria-pressed',String(tab===button));
  const command=commands[button.textContent];
  get('command').textContent=command;
  get('how').textContent=command.startsWith('https')?'Add this URL as a custom MCP connector where your plan and workspace allow it.':'Run this command in your terminal, then reopen your client.';
  const claude=button.textContent==='Claude'||button.textContent==='Claude Code';
  get('claude-links').hidden=!claude;
  if(claude){
    get('how').textContent='Choose one DYOR.tax Tools option. The connector adds eight tools. The plugin also adds the crypto-tax skill. '+
      (button.textContent==='Claude'?'For manual setup, use the URL above.':'For manual setup, run the command above.');
  }
  get('copy').textContent='Copy';
};
get('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(get('command').textContent);get('copy').textContent='Copied'}
  catch{get('copy').textContent='Select text'}
};
window.addEventListener('pagehide',clear);
