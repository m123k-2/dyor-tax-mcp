# DYOR.tax Tools

Check the format of a Coinbase or Binance export on your device. Find official tax sources and see a synthetic Spanish ETH sale in an MCP client.

[Open the local CSV checker](https://mcp.dyor.tax/) · [Connect an assistant](https://mcp.dyor.tax/#connect) · [Privacy](https://mcp.dyor.tax/privacy)

[Sample reports](docs/examples/README.md) · [Cline setup](llms-install.md)

## Connect

In Claude, choose the [DYOR.tax Tools connector](https://claude.ai/directory/dyor-tax-mcp) for the eight read-only tools or the [Claude plugin](https://claude.ai/plugins/id/56c83513-40d6-411b-adf3-38600a3580c9%40anthropic-plugin-directory?via=directory) to include the crypto-tax skill. A single installation is enough. Manual setup follows below.

Use the Streamable HTTP endpoint `https://mcp.dyor.tax/mcp`. The public connection is read-only and requires no account. Never send files, wallet addresses, account identifiers or credentials to an assistant.

For Codex, run

```sh
codex mcp add dyor-tax --url https://mcp.dyor.tax/mcp
```

For Claude Code, run

```sh
claude mcp add --transport http dyor-tax https://mcp.dyor.tax/mcp
```

To include the crypto-tax skill, install the plugin instead of registering the server twice. In Claude Code, use `/plugin install dyor-tax --marketplace m123k-2/dyor-tax-mcp`. The namespaced skill is `/dyor-tax:crypto-tax`. In Codex CLI, use `codex plugin marketplace add m123k-2/dyor-tax-mcp` and run `codex plugin add dyor-tax@dyor-tools`.

In ChatGPT or Claude, use the endpoint as a custom connector if your plan and workspace permit it. The same endpoint works with clients supporting Streamable HTTP and the MCP versions negotiated by the bundled SDK. Availability in a provider's public directory requires a separate review.

[Official MCP Registry entry](https://registry.modelcontextprotocol.io/v0.1/servers/tax.dyor.mcp%2Ftools/versions/latest) · [Plugin release and walkthrough](https://github.com/m123k-2/dyor-tax-mcp/releases/tag/v0.1.0)

## Try it

| Ask your assistant | What happens |
| --- | --- |
| What should I export from Binance? | Get the transaction history guide and checks for date gaps and fees. |
| Check my Coinbase CSV format privately. | Open the browser checker yourself. Results stay in the tab. |
| Find the UK tax authority’s crypto disposal guidance for 2025. | Get the source and verify the period before relying on it. |
| Show a synthetic ETH sale at €2,400 in Spain for 2025. | See €1,400 gain and €18 income separately, with public example files. |
| Why does a report flag missing basis? | Get checks for prior acquisitions and incoming transfers. |

The example comes from the DYOR.tax sandbox. Only the hypothetical sale price varies. It is not a personal tax calculation. The separate tax engine, customer accounts and paid reports are outside this repository. No trades, transfers, personal tax advice or filing.

## Local CSV checks

Use a UTF-8 file up to 5 MiB. The checker recognizes Coinbase transaction history, Binance transaction history and a limited seven-column generic format. For Binance transaction history, it also recognizes complete Polish, French and German seven-column layouts. Check that the timestamps in these exports use UTC. It can normalize known header variants and delimiters while keeping the records in order. Review the original file and keep a backup. A record ordinal counts data records after the header, skipping empty lines. A quoted multiline cell belongs to one record.

The browser and CLI stop when they recognize a calculated report (`REPORT_NOT_HISTORY`), a Coinbase Pro ledger or fills file (`PRO_LEDGER`), or a detailed multi-asset statement (`DETAILED_STATEMENT`). Keep the original file and use its dedicated importer. For a calculated report, get the original transaction history from the exchange. The check uses headers, never the filename.

The format check cannot establish that all your accounts, years, currencies, fees or operations have been covered. It cannot verify prices, tax treatment or a complete transaction history. A count of zero format issues says nothing about the number of accounting issues. Never change an economic event to make it pass.

For the optional local command, use Node 24 and the committed lockfile. Store your inputs and results outside this repository.

```sh
npm ci --ignore-scripts
node cli.js /path/to/statement.csv
node cli.js /path/to/statement.csv --save /path/to/new-copy.csv
```

The command prints counts, UTC years and diagnostic codes. It refuses to overwrite a file. Exit status 2 means review items, 1 means a file or format error. The CLI has no network operations. Avoid sharing the command line if a path contains sensitive information.

For an unknown, consistently delimited table, match seven columns in the browser or specify their one-based positions in the following order. A copy includes the selected fields only. An eighth column such as a memo is omitted. Confirm all economic fields are represented before creating a copy. Never use a mapping to bypass a warning for a native format.

```sh
node cli.js /path/to/unknown.csv --map 2,1,3,4,5,6,7 --save /path/to/generic.csv
```

The generic columns are `timestamp,type,asset,quantity,value,currency,fee`. Use a UTC timestamp such as `2025-01-21T12:00:00Z`, a positive quantity and gross value, and a nonnegative fee in the reporting currency. Supported examples use EUR for ES and USD for US. Allowed operations are `buy`, `sell`, `staking_reward`, `lending_interest` and `airdrop`. Income fees must be zero. Swaps, transfers and derivatives require separate records.

## Tools

| Name | Scope |
| --- | --- |
| `dyor_get_export_guide` | Coinbase and Binance |
| `dyor_detect_and_validate_csv` | Link to the local checker. No file arguments or server upload. |
| `dyor_get_generic_schema` | Simple ES or US format |
| `dyor_validate_mapping` | Column positions and width only |
| `dyor_get_tax_rules` | Official source lookup for 14 countries. Rates, deadlines and year-specific tax rules are not certified. |
| `dyor_explain_treatment` | Record checklist and official sources |
| `dyor_explain_flag` | How to investigate a review reason |
| `dyor_preview_report` | Synthetic Spanish example, including an optional MCP App view |

## Development

Claude reads `plugins/dyor-tax`. The Codex marketplace and the OpenAI archive use `plugins/openai/dyor-tax`. Both contain the same skill and point at the same endpoint. Keep platform settings in their own directory. The test suite checks the shared files for drift.

Run `npm test`, `npm run build` and `npm run dev`. Test with synthetic statements only. The optional `npm run smoke` uses the public service and the fixed synthetic case. Never include a customer file or screenshot in a public issue. Contact [support](https://dyor.tax/contact) for service issues.

## License

The public code and plugin in this repository are released under the [MIT License](LICENSE). The license covers this package only. The hosted service, tax calculation engine and private integrations are separate.
