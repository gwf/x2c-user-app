# Build an app in x2c.build

Clone this project, open it in your agent and describe your app. For example,
“Make a two-player scoreboard with undo and reset. Show it running here.”

The agent edits, runs and tests your program in the visible
[public IDE](https://x2c.build/ide/). **My apps** saves source in that
browser profile. A Git clone contains the starter, not your browser drafts.

```sh
git clone https://github.com/gwf/x2c-user-app.git
cd x2c-user-app
```

## Connect over MCP

Use Node.js 22 or later. Open the project in a client that reads
[.mcp.json](.mcp.json) or [Codex project settings](.codex/config.toml).
Both start the same pinned local relay. For other clients, copy the
`x2c-ide` server entry into the client's MCP configuration and restart
the session. Configure the server only once. If your agent does not load
[AGENTS.md](AGENTS.md) automatically, point it there.

Review the project before trusting its configuration. Select **Connect
agent** in the IDE if access is off. Your browser may ask for local network
access. The IDE remembers the grant. Shared source links require a new grant.

The relay listens on loopback port 9444 and accepts the x2c.build browser
origin. It has no password. Other local programs can use connected tools.
Use **Disconnect agent** to revoke access. Direct WebMCP in the integrated
browser also works without the relay.

If **Update ready** appears, the open IDE can still run an older version.
Save your drafts and finish active sessions before closing all IDE windows.
Reopen the IDE to load the update.

## Keep working

Ask for changes in the same conversation. **Share** in Output shares a
running build. **Share source** in the file menu shares editable code.
Review the sharing dialog before uploading anything.
