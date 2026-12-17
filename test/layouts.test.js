import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inspect,manualLayout,CheckError} from '../src/check.js';

const blocked={
  REPORT_NOT_HISTORY:[
    'Date,Asset,Amount,Type,Proceeds / Income Value (AUD),Cost Basis (AUD),Fee (AUD),Disposal Result (AUD),Hash',
    'Date,Asset,Type,Amount,Proceeds (ZAR),Cost Basis (ZAR),Fees (ZAR),Gain/Loss (ZAR),Holding Days,Term,Review',
    'Date,Asset,Type,Amount,Value (EUR),Price at Receipt (EUR)'
  ],
  PRO_LEDGER:[
    'portfolio,type,time,amount,balance,amount/balance unit,transfer id,trade id,order id',
    'portfolio,trade id,product,side,created at,size,size unit,price,fee,total,price/fee/total unit'
  ],
  DETAILED_STATEMENT:[
    'Operation,Transaction ID,Primary Asset,Realized Amount For Primary Asset,Base Asset,Quote Asset,Realized Amount For Quote Asset,Fee Asset'
  ]
};

for(const [code,headers] of Object.entries(blocked)){
  test('Detect '+code+' before either mapping path',()=>{
    for(const header of headers) for(const d of [',',';','\t']){
      const fields=header.split(',');
      for(const leading of ['','\uFEFFReport\r\n\r\n']){
        const csv=leading+fields.map(h=>'"'+h+'"').join(d)+'\r\n'+fields.map(()=>'x').join(d);
        for(const fn of [inspect,manualLayout])assert.throws(()=>fn(csv),e=>e instanceof CheckError && e.message===code);
      }
    }
  });
}
test('An extra cost basis column alone cannot turn raw history into a tax report',()=>{
  const text='Timestamp,Transaction Type,Asset,Quantity Transacted,Price Currency,Cost Basis (EUR)\n2025-01-21 12:00:00 UTC,Buy,ETH,2,EUR,3000';
  assert.equal(inspect(text).source,'coinbase');
  assert.equal(manualLayout('Date,Asset,Amount,Type,Cost Basis (EUR),Gross,Fee,Currency\n2025-01-01T00:00:00Z,ETH,1,buy,20,20,0,EUR').rows.length,1);
});

const histories=[
  'Identyfikator użytkownika;Czas;Konto;Operacja;Moneta;Zmień;Uwagi',
  'Identifiant utilisateur;Durée;Compte;Opération;Jeton;Change;Remarque',
  'Benutzer-ID;Zeit;Konto;Vorgang;Coin;Ändern;Anmerkung'
];
test('Complete localized Binance transaction history labels preserve all data and column positions',()=>{
  const row='1;25-01-15 10:00:00;Spot;Deposit;BTC;0.01;memo';
  for(const header of histories){
    const result=inspect('\uFEFF'+header.normalize('NFD')+'\r\n'+row);
    assert.equal(result.source,'binance');
    assert.deepEqual(result.headers,['User_ID','UTC_Time','Account','Operation','Coin','Change','Remark']);
    assert.equal(result.issues.length,0);
    assert.deepEqual(result.rows,[row.split(';')]);
    assert.deepEqual(inspect(result.csvText).rows,result.rows);
    const reverse=t=>t.split(';').reverse().join(';');
    assert.deepEqual(inspect(reverse(header)+'\n'+reverse(row)).headers,[...result.headers].reverse());
    assert.equal(inspect(header.split(';').slice(0,6).join(';')+'\n'+row),null);
    assert.throws(()=>manualLayout(header+'\n'+row),/AMBIGUOUS_CSV/);
  }
  assert.throws(()=>inspect(histories[0].replace('Moneta','Konto')+'\n'+row),/DUPLICATE_HEADER/);
  assert.equal(inspect(histories[0].replace('Czas','Time')+'\n'+row),null);
});
