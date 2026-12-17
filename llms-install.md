# Connect DYOR.tax Tools in Cline

The remote server uses Streamable HTTP. There is no local server process, repository checkout, authentication or package installation.

In Cline, open MCP Servers, then choose Configure MCP Servers. Merge the `dyor-tax` entry below into the existing `mcpServers` object. Keep the other entries and existing permissions. Leave automatic approvals off.

```json
{
  "mcpServers": {
    "dyor-tax": {
      "type": "streamableHttp",
      "url": "https://mcp.dyor.tax/mcp",
      "disabled": false,
      "autoApprove": []
    }
  }
}
```

With the [Cline CLI](https://docs.cline.bot/mcp/mcp-overview), the equivalent command for a new entry is

```sh
cline mcp add dyor-tax https://mcp.dyor.tax/mcp --transport http
```

Confirm the URL in the wizard and leave headers empty. Use either method once. Check that eight read-only tools appear. To test, ask for a Binance export guide. The response should explain transaction history and mention `UTC_Time`, `Operation`, `Coin` and `Change`.

No exchange API keys, wallet addresses or personal files are needed. The [CSV checker](https://mcp.dyor.tax/) runs locally in the browser. The public server supports educational examples only. [Data handling](https://mcp.dyor.tax/privacy).
