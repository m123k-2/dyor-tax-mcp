# DYOR.tax Tools

Use the crypto-tax skill for Coinbase and Binance export checks, public tax sources and a synthetic Spanish ETH sale. The remote connection is read-only and has no login. Choose a file in the [local checker](https://mcp.dyor.tax/) to keep it on this device. Never send credentials or records in chat.

See the [installation guide](https://github.com/m123k-2/dyor-tax-mcp) and [privacy notice](https://mcp.dyor.tax/privacy).

Install in Claude Code with `/plugin install dyor-tax --marketplace m123k-2/dyor-tax-mcp`.

## Data flow

The skill calls the declared DYOR.tax server. Use only a country and period, predefined topics or flags, numeric column positions and a hypothetical sale price. For the synthetic example, the server forwards just that price to the DYOR.tax demo service. The example runs against a fixed synthetic statement on Railway. The demo may cache the public example for ten minutes. The browser checker reads CSVs locally. Keep personal files, wallet addresses and credentials out of Claude. No trading, account access, personal tax advice or filing is available.

[Support](https://dyor.tax/contact) · [Terms](https://dyor.tax/terms-of-use)
