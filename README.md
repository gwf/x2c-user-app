# x2c WebMCP trial setup

Use macOS with Python 3, Chrome 150 or later, Node.js with npx, and Codex Desktop. The connector uses a pinned package from the public npm registry.

1. From the project or one of its worktrees, run `python3 .codex/chrome_webmcp.py launch`. To use a development server, add `--url` followed by its full HTTP(S) loopback IDE URL.
2. In the new Chrome window, select **Connect agent** in the IDE.
3. Create a Codex worktree from this project and start a fresh session there. If Codex prompts for trust, verify the worktree path.
4. Ask Codex to verify `workspace_status` before beginning app work.

The launcher creates a fresh profile each time. All worktrees of this repository connect to its most recently launched profile. Launch Chrome once for each trial. The connector allowlist limits requests to the selected IDE origin. Chrome profiles, logs, and the npm cache live in the current user’s Application Support directory.

Leave the dedicated window open while working. When finished, close that window only.
