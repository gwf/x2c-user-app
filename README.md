# Build an app in x2c.build

Clone this project, open it in your agent and describe your app. For example,
“Make a two-player scoreboard with undo and reset. Show it running here.”

The agent edits, runs and tests your program in the visible
[public IDE](https://x2c.build/agent/). **My apps** saves source in that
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

If the agent clones this project during a conversation, its client may
have already loaded the MCP configuration. The agent can run
[`node mcp.mjs`](mcp.mjs) in the clone before opening the IDE. This
client reads the same server entry and calls the relay over MCP on
standard input and output. It needs no additional packages.

The optional [Codex adapter](codex.js) opens the integrated tab and
keeps the MCP client session for subsequent commands. Review the adapter
before using it in functions.exec. It runs with the agent's tool access.

See the [command reference](docs/REFERENCE.md) for individual calls,
resuming existing drafts, x2c conventions and iPhone device capabilities.

Review the project before trusting its configuration. Select **Connect
agent** in the IDE if access is off. Your browser may ask for local network
access. The IDE remembers the grant. Shared source links require a new grant.

The relay listens on loopback port 9444 and accepts the x2c.build browser
origin. It has no password. Other local programs can use connected tools.
Use **Disconnect agent** to revoke access.

[The online entry point](https://x2c.build/agent/) loads the current IDE
even when the [offline IDE](https://x2c.build/ide/) shows **Update ready**.
Both share your drafts in the same browser profile. You can leave other
windows open.

## Keep working

Ask for changes in the same conversation. **Share** in Output shares a
running build. **Share source** in the file menu shares editable code.
Review the sharing dialog before uploading anything.
