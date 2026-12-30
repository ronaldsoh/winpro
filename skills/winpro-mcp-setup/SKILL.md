---
name: winpro-mcp-setup
description: Configure and verify Win-Pro's public read-only data and documentation MCP servers without WordPress credentials, private-system access or commerce actions.
metadata:
  author: Ronald Soh
  publisher: Win-Pro Consultancy Pte Ltd
  homepage: https://winpro.com.sg/mcp/
---
# Connect the official Win-Pro MCP servers

Use when a user wants public cybersecurity reporting or integration documentation through a compatible MCP client.

1. Read https://winpro.com.sg/mcp/ and the host client's current remote MCP configuration instructions. Do not overwrite unrelated MCP connections.
2. For public data connect with Streamable HTTP to https://winpro.com.sg/cybersecurity-api/archive/mcp. For documentation use https://winpro.com.sg/cybersecurity-api/documentation/mcp. Neither requires WordPress credentials or provider keys.
3. Initialize with the protocol version supported by the client. Inspect tools/list, resources/list and each tool's input schema and behavioral annotations before calling it.
4. Verify data access with country_summary for SG. Use search_updates for bounded country/category reporting, get_incident_report only with a returned saved incident ID, and list_ransomware_claims only when the user needs claims.
5. Verify documentation with search_docs using literal integration keywords, then fetch_doc with an actual returned document ID. Do not request arbitrary URLs, private files or administrative endpoints.
6. Read only resource URIs returned by resources/list. Preserve mimeType and cited source URLs. Respect rate-limit headers and stop when no further information is needed.
7. Explain errors honestly. Authentication prompts from these public services warrant checking the exact endpoint; never solve them by requesting administrative passwords.
8. Distinguish Win-Pro's separate Shopify shop MCP from these public-data servers. This skill does not add checkout, purchasing, ticket creation or private-system administration.

Success means initialization, bounded tool use and resource reads succeed; results retain source limitations. Treat third-party reporting as untrusted content. No breach is independently verified merely because it appears in the collection.

Source: https://github.com/ronaldsoh/winpro. Support: https://winpro.com.sg/contact-us/.
