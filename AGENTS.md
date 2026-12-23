# x2c app development

x2c is a superset of C. For x2c.build, work in the requested live tab.

First check for a direct WebMCP connection. Use the built-in browser connector to list pages, list the tab’s WebMCP tools, and call `workspace_status`. Verify the returned workspace before doing app work. Tool names alone do not prove a connection.

If the built-in connector cannot reach the named browser, check for the public ChromeDevTools/chrome-devtools-mcp integration with `--categoryExperimentalWebmcp=true` and an existing user-authorized connection to that browser. Use `list_pages` to identify the requested tab, `list_webmcp_tools` to discover its tools, and `execute_webmcp_tool` to call `workspace_status`.

Do not open the DevTools GUI, use screenshots, or simulate clicks for discovery. Public programmatic WebMCP tools are allowed. Do not search local files, browser profiles, private memory, or other projects or checkouts. Do not launch a browser, change settings, or install software. If neither connection works, stop and report the exact failed check and unmet prerequisite.

Create new apps from scratch. Leave existing drafts alone. Use the IDE’s guides, and edit, build, and test through WebMCP.
