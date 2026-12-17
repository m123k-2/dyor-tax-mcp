export const guides={
  coinbase:{
    guide:'https://help.coinbase.com/en/coinbase/taxes/tools/statements',
    export:'From Statements, create a custom CSV of all transactions, all assets and the full relevant period. Include earlier purchases. Keep Notes for conversions and any original fee and currency fields.',
    required:['Timestamp','Transaction Type','Asset','Quantity Transacted','Price Currency'],
    check:'Use transaction history. A gain/loss summary alone omits the original trade records. Check any separate historical Pro activity for overlap.'
  },
  binance:{
    guide:'https://www.binance.com/en/support/faq/detail/990afa0a0a9341f78e7a9298a9575163',
    export:'Generate Transaction History for all accounts and coins. Export consecutive date windows, including purchases before the reporting period. Unzip locally first.',
    required:['UTC_Time','Operation','Coin','Change'],
    check:'Keep account, fee, spend and revenue rows. Retain identical partial fills. Verify gaps and overlaps per account. Do not mix in Order History as a second copy of the same trades.'
  }
};
export const flags={
  missing_basis:'Compare prior purchases and incoming transfers with the sale. Recover the earlier exchange or wallet history before estimating gains.',
  unpaired_convert:'Check both assets and quantities in the original conversion record. Keep the Notes field. A sale without its matching acquisition can distort later gains.',
  unpaired_fee:'Find the fee asset, amount and matching trade. A fee in a third token needs its own valuation.',
  unknown_operation:'Look up the original transaction and its meaning. Leave it unresolved until identified. Never rename an unknown operation to a transfer just to import it.',
  currency:'Preserve the original price currency and verify the conversion date and rate. A currency label change alone cannot convert a value.',
  duplicate:'Compare transaction identifiers, account, time, quantity and split fills across exports. Keep every legitimate fill and remove only verified duplicates from a working copy.',
  custody:'Reconcile each custodian and year-end balance against its statement. A custody flag alone does not establish a filing obligation.',
  incomplete_history:'Check all exchange subaccounts, wallet networks, date windows, filters and earlier acquisitions. A successful format check cannot certify the completeness of your history.'
};
