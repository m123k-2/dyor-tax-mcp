---
name: crypto-tax
description: Help prepare cryptocurrency tax records with DYOR.tax export instructions, local CSV format checks, tax authority sources and synthetic examples. Use for preparing or troubleshooting records, never for account access, trading or filing.
---

# Prepare crypto records

For an export question, identify the exchange and use `dyor_get_export_guide`. Include earlier acquisitions and check for gaps and overlaps across accounts. Keep original files unchanged.

For CSV checks, give the user the checker link from `dyor_detect_and_validate_csv`. Have them choose a file locally. Keep files, paths, account identifiers, addresses, API keys and transaction details out of the conversation and tool calls. The checker returns no data to the assistant. Discuss only the issue categories or counts the user chooses to share.

For custom layouts, consult `dyor_get_generic_schema` and use `dyor_validate_mapping` with numeric column positions. For an unknown layout, have the user choose the corresponding columns in the local checker. Only those seven columns will appear in the new copy. Keep the original. Confirm the currency, fee denomination, UTC timestamps and gross values. Leave unsupported operations unresolved. An export check cannot prove the tax treatment or completeness of a history.

For a tax source, ask for the explicit country of residence and year ending the period. Use `dyor_get_tax_rules` or `dyor_explain_treatment` to locate the authority. Check which year the source covers. Avoid inferring rates, deadlines or a personal tax amount.

Use `dyor_explain_flag` for review reasons. If asked for an example, use `dyor_preview_report` with a hypothetical whole-euro ETH sale price. Label the Spain 2025 example as synthetic, distinguish the gain from income, and show the example links. If unavailable, say so. The public server cannot calculate or retrieve a personal report.
