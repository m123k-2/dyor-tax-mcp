import Papa from 'papaparse';

// This module runs locally. Only static codes and record ordinals leave the checker UI.
export const generic = ['timestamp','type','asset','quantity','value','currency','fee'];
export const operations = ['buy','sell','staking_reward','lending_interest','airdrop'];
const required = {
  coinbase: ['Timestamp','Transaction Type','Asset','Quantity Transacted'],
  binance: ['UTC_Time','Operation','Coin','Change'],
};
const optional = {
  coinbase: ['ID','Price Currency','Price at Transaction','Subtotal',
    'Total (inclusive of fees and/or spread)','Fees and/or Spread','Notes'],
  binance: ['User_ID','Account','Remark'],
};
const key = s => s.trim().toLowerCase().replace(/[\s_-]+/g,' ');
const aliases = {
  coinbase: { 'timestamp (utc)':'Timestamp','transaction timestamp (utc)':'Timestamp',
    'spot price currency':'Price Currency','spot price at transaction':'Price at Transaction',
    'fees':'Fees and/or Spread','total (inclusive of fees)':'Total (inclusive of fees and/or spread)' },
  binance: { 'time':'UTC_Time','time (utc)':'UTC_Time','date (utc)':'UTC_Time',
    'utc time':'UTC_Time','utc timestamp':'UTC_Time','user id':'User_ID','remarks':'Remark' },
};
const layouts = Object.keys(required).map(source => {
  const names = new Map([...required[source],...optional[source]].map(k=>[key(k),k]));
  for (const [k,v] of Object.entries(aliases[source])) names.set(k,v);
  return {source,names};
});
export class CheckError extends Error {
  constructor(code, record=0, count=1) {
    super(code);
    this.record=record;
    this.count=count;
  }
}
function insist(ok,code,record=0){if(!ok) throw new CheckError(code,record)}
const parse = (s,d,preview) => Papa.parse(s,{delimiter:d,preview,skipEmptyLines:true});
const number = /^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d{1,3}(?:\.\d{3})+(?:,\d+)?)(?:[eE][+-]?\d+)?$/;
function dateOk(s) {
  const m=/^(\d{2}|\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d):(\d\d)(?:\.\d{1,9})?(?: UTC|Z|[+-]\d\d:?\d\d)?$/.exec(s);
  if (!m) return false;
  const [y,mo,d,h,min,sec]=m.slice(1).map(Number);
  const offset=/[+-](\d\d):?(\d\d)$/.exec(s);
  if(offset && (+offset[1]>23 || +offset[2]>59)) return false;
  const ts=new Date(Date.UTC(m[1].length===2?2000+y:y,mo-1,d));
  return ts.getUTCDate()===d && mo>0 && mo<=12 && h<24 && min<60 && sec<60;
}
// An exchange name in a filename does not establish that the file contains
// original trades. These layouts lose information in a seven-column mapping.
function checkSourceLayout(fields) {
  const columns = new Set(fields.map(h => key(h).replace(/\s*\([a-z]{3}\)$/, '')));
  const has = (...names) => names.every(n => columns.has(n));
  insist(!isComputedReport(fields),'REPORT_NOT_HISTORY');
  if (has('portfolio','trade id') && (
      has('amount/balance unit','balance','transfer id') ||
      has('product','side','created at','size unit','price/fee/total unit')))
    throw new CheckError('PRO_LEDGER');
  if (has('operation','transaction id','primary asset','base asset','quote asset',
      'fee asset','realized amount for primary asset','realized amount for quote asset'))
    throw new CheckError('DETAILED_STATEMENT');
}
// Match only complete localized Transaction History headers. Keep columns
// in their original order and never translate the underlying operations.
const localizedBinance = [
  ['Identyfikator użytkownika','Czas','Konto','Operacja','Moneta','Zmień','Uwagi'],
  ['Identifiant utilisateur','Durée','Compte','Opération','Jeton','Change','Remarque'],
  ['Benutzer-ID','Zeit','Konto','Vorgang','Coin','Ändern','Anmerkung'],
].map(row => new Map(row.map((s,i)=>[key(s.normalize('NFC')),
  ['User_ID','UTC_Time','Account','Operation','Coin','Change','Remark'][i]])));
function localizedHistory(fields) {
  if (fields.length !== 7) return null;
  const keys=fields.map(s=>key(s.normalize('NFC')));
  const layout=localizedBinance.find(d=>keys.every(k=>d.has(k)));
  return layout ? keys.map(k=>layout.get(k)) : null;
}
// Computed records do not substitute for the original trade history.
function isComputedReport(fields) {
  const columns = new Set(fields.map(h => key(h).replace(/\s*\([a-z]{3}\)$/, '')));
  const has = (...names) => names.every(n => columns.has(n));
  return has('date','asset','amount','type') && (
      has('proceeds / income value','cost basis','fee','disposal result') ||
      has('proceeds','cost basis','fees','gain/loss','holding days','term') ||
      has('value','price at receipt'));
}
function findHeader(text, allowGeneric) {
  const sample=text.slice(0,16384).split('\n',12);
  for(let i=0;i<sample.length;i++) {
    for(const delimiter of [',',';','\t']){
      const {data,errors}=parse(sample[i],delimiter,1);
      const fields=data[0];
      if(errors.length || !fields || fields.length<4) continue;
      checkSourceLayout(fields);
      const candidates=[];
      const localized=localizedHistory(fields);
      if(localized){
        insist(new Set(localized).size===fields.length,'DUPLICATE_HEADER');
        candidates.push({source:'binance',headers:localized});
      }
      for(const {source,names} of layouts) {
        const headers=fields.map(h=>names.get(key(h))||h.trim());
        if(required[source].every(h=>headers.includes(h))) candidates.push({source,headers});
      }
      if(allowGeneric && i===0 && generic.every(h=>fields.includes(h))) candidates.push({source:'generic',headers:fields});
      if(!candidates.length) continue;
      insist(candidates.length===1,'AMBIGUOUS_CSV');
      const {source,headers}=candidates[0];
      insist(headers.every(h=>h && h.length<=200) && headers.length<=128 &&
        new Set(headers.map(key)).size===headers.length,'DUPLICATE_HEADER');
      // A metadata preamble cannot include an earlier table or a plausible transaction.
      for(const line of sample.slice(0,i)){
        const before=parse(line,delimiter,1).data[0]||[];
        insist(before.filter(s=>s.trim()).length<3 && !/\d{2}-\d\d-\d\d/.test(line),'CHECK_PREAMBLE');
      }
      return {i,delimiter,source,headers,fields};
    }
  }
  return null;
}
export function inspect(text,{allowGeneric=true,currency,maxBytes=5*1024*1024}={}) {
  insist(typeof text==='string' && !/[\u0000\uFFFD]/.test(text),'INVALID_CSV');
  insist(new TextEncoder().encode(text).length<=maxBytes,'CHECK_FILE_SIZE');
  text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  const found=findHeader(text,allowGeneric);
  if(!found) return null;
  const {i,delimiter,source,headers,fields}=found;
  const table=text.split('\n').slice(i).join('\n');
  const {data,errors}=parse(table,delimiter);
  insist(!errors.length,'INVALID_CSV',Math.max(0,errors[0]?.row||0));
  data.shift();
  insist(data.length>0,'EMPTY_CSV');
  const issues=[], years=new Set(), seen=new Set();
  const columns=Object.fromEntries(headers.map((h,n)=>[h,n]));
  let genericCurrency=currency;
  const check=(row,n)=>{
    insist(row.length===headers.length,'ROW_WIDTH',n);
    const get=h=>(row[columns[h]]??'').trim();
    const time=get(source==='binance'?'UTC_Time':source==='coinbase'?'Timestamp':'timestamp');
    const type=get(source==='binance'?'Operation':source==='coinbase'?'Transaction Type':'type');
    const qty=get(source==='binance'?'Change':source==='coinbase'?'Quantity Transacted':'quantity');
    const asset=get(source==='binance'?'Coin':source==='coinbase'?'Asset':'asset');
    insist(dateOk(time),'CHECK_TIME',n);
    years.add(Number(time.split('-')[0].padStart(4,'20')));
    insist(type && asset && !/^[=+@-]/.test(asset),'MISSING_FIELD',n);
    insist(number.test(qty) && !/^[+-]?0+(?:[.,]0+)?(?:e[+-]?\d+)?$/i.test(qty),'CHECK_QUANTITY',n);
    if(source==='binance') insist(/^[+-]?\d+(?:\.\d+)?$/.test(qty),'CHECK_QUANTITY',n);
    if(source==='coinbase') {
      insist(/^[A-Z]{3}$/.test(get('Price Currency')),'CHECK_CURRENCY',n);
      if(type.toLowerCase()==='convert') insist(get('Notes'),'CHECK_CONVERT',n);
      const fee=get('Fees and/or Spread');
      if(fee) insist(number.test(fee.replace(/^(?:[A-Z]{3}|[A-Z]{0,2}\p{Sc})\s*|\s*(?:[A-Z]{3}|\p{Sc})$/gu,'')),'CHECK_FEES',n);
    }
    if(source==='generic') {
      insist(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(time),'CHECK_TIME',n);
      insist(operations.includes(type.toLowerCase()),'UNSUPPORTED_TYPE',n);
      insist(/^[A-Z0-9][A-Z0-9._-]{0,20}$/i.test(asset) && asset.toUpperCase()!==get('currency').toUpperCase(),'MISSING_FIELD',n);
      insist(['EUR','USD'].includes(get('currency')) && (!genericCurrency||get('currency')===genericCurrency),'CHECK_CURRENCY',n);
      genericCurrency=get('currency');
      for(const h of ['quantity','value','fee']) {
        const amount=get(h);
        insist(/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(amount) && +amount<=Number.MAX_SAFE_INTEGER &&
          (+amount>0 || (h==='fee' && /^0(?:\.0+)?$/.test(amount))),'CHECK_NUMBER',n);
      }
      insist(['buy','sell'].includes(type.toLowerCase())||+get('fee')===0,'CHECK_FEES',n);
    }
    if(source!=='binance'){
      const id=source==='generic'?JSON.stringify([+new Date(time),type.toLowerCase(),asset.toUpperCase(),+qty,+get('value'),get('currency'),+get('fee')])
        :get('ID')||JSON.stringify(row);
      insist(!seen.has(id),'DUPLICATE_ROW',n);
      seen.add(id);
    }
  };
  data.forEach((row,index)=>{
    try{check(row,index+1)}catch(e){if(!(e instanceof CheckError))throw e;issues.push({record:e.record,code:e.message})}
  });
  const changed=headers.filter((h,n)=>h!==fields[n]).length;
  const repaired=changed>0 || delimiter!==',';
  const csvText=repaired?Papa.unparse([headers,...data],{newline:'\n'}):table;
  return {source,headers,rows:data,issues,changed,repaired,csvText,years:[...years].sort()};
}

export function summary(file) {
  return {source:file.source,records:file.rows.length,yearsUTC:file.years,renamedColumns:file.changed,
    reformatted:file.repaired,needsReview:file.issues.length,issues:file.issues,stage:'format_only'};
}

// Preserve values. Refuse an export instead of inserting apostrophes into economic fields.
export function canSave(file) {
  const safe=cell=>!/^\s*[=+@-]/.test(cell)||/^[+-]\d+(?:[.,]\d+)?(?:e[+-]?\d+)?$/i.test(cell.trim());
  return !file.issues.length && file.headers.every(safe) && file.rows.every(row=>row.every(safe));
}

// A manual mapping copies columns by position. Never guess semantic equivalence,
// infer missing amounts, silently drop records or override a known native layout.
export function manualLayout(text) {
  insist(typeof text==='string' && !/[\u0000\uFFFD]/.test(text),'INVALID_CSV');
  insist(new TextEncoder().encode(text).length<=5*1024*1024,'CHECK_FILE_SIZE');
  text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  insist(!findHeader(text,true),'AMBIGUOUS_CSV');
  const matches=[];
  for(const d of [',',';','\t']){
    const {data,errors}=parse(text,d);
    const headers=data[0]||[];
    if(errors.length || data.length<2 || headers.length<7 || headers.length>128 ||
      !headers.every(h=>h.trim().length && h.length<=120 && !/[\r\n]/.test(h)) ||
      new Set(headers.map(key)).size!==headers.length ||
      data.some(row=>row.length!==headers.length))continue;
    matches.push({headers,rows:data.slice(1)});
  }
  insist(matches.length===1,'UNKNOWN_CSV');
  return matches[0];
}
export function mapColumns(table,positions) {
  insist(Array.isArray(positions) && positions.length===generic.length &&
    new Set(positions).size===generic.length &&
    positions.every(n=>Number.isInteger(n) && n>=1 && n<=table.headers.length),'CHECK_MAPPING');
  const rows=table.rows.map(row=>positions.map(i=>row[i-1]));
  const file=inspect(Papa.unparse([generic,...rows],{newline:'\n'}));
  insist(file?.source==='generic' && file.rows.length===rows.length &&
    rows.every((r,i)=>r.every((cell,j)=>cell===file.rows[i][j])),'INVALID_CSV');
  file.changed=positions.filter((v,i)=>table.headers[v-1]!==generic[i]).length;
  file.repaired=true;
  file.omittedColumns=table.headers.length-positions.length;
  return file;
}
