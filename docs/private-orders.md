# Optional private order adapter

The public entry point and public tool catalog do not include this adapter. Deploy src/orders.js only as a separate test service with its own PRIVATE_ORIGIN, REPORT_ORIGIN, rate limiter, ORDERS service binding and ORDERS_ENABLED=true. No public routing, secrets or production configuration are supplied here.

Use a high-entropy short-lived approval for one report via the transport Authorization header. Never paste the credential, private CSV, wallet address or customer details into chat. Only use clients with appropriate private storage. A server-side service binding must verify grants, prices, payment, eligibility and expiry. It receives the tool name and format only. Remove the binding or disable the flag to roll back. No package or schema change.
