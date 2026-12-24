# Build apps in the public x2c IDE

Use **MCP** for all IDE operations. Open https://x2c.build/agent/ in the
integrated browser and leave the app running there. This is the public IDE
outside the offline cache. Do not switch to direct WebMCP, a local build,
a debugging port or a separate browser.

## Start immediately

1. Start the relay **before** opening the IDE. Take one of these paths.

   - If the project MCP server is available, call `webmcp_list_sources`
     on `x2c-ide` and keep the existing source IDs. In Codex look for
     `tools.mcp__x2c_ide__webmcp_list_sources`.
   - **Cloned during this chat?** If the MCP tools are absent, run
     `node mcp.mjs` in the clone with `tty:true` and `yield_time_ms:1000`.
     Keep its session ID. Wait for `"ready":true`. This bundled MCP client
     starts the same server from .mcp.json. No install or restart is needed.

2. For a new app open the IDE once. In Codex use `open_in_codex` with
   `{target:{type:"browser",url:"https://x2c.build/agent/"},placement:"right"}`.
   If queued, show this chat once with `navigate_to_codex_page` using
   the returned threadId. If the panel tool is absent, use
   `cua.createBrowserTab("iab","https://x2c.build/agent/",{visible:true})`.
   In a client without an integrated browser, open the public IDE with
   `webmcp_open_page` if appropriate. Preserve other sessions and tabs.
3. If access is off, select **Connect agent** in this tab for the task.
   Leave browser permission prompts to the user. Shared source links need
   separate approval. **Agent access on** alone does not prove connectivity.
4. Read `workspace_status` over MCP. Use the current file and revision to
   create the named draft immediately.

   - With the configured server, poll `webmcp_list_sources` briefly for
     the new source at the exact URL with tools. For an existing session
     use the source you already identified. Match `webmcp_list_tools`
     entries by `sources[0].sourceId`. Pass the exact advertised name,
     including any suffix, to `webmcp_call_tool` with `arguments`.
     Refresh names when tabs change. Never guess among sources.
   - With `node mcp.mjs`, send one JSON array per line to the same session.
     It selects the new source, prints its ID and handles suffixes.
     For example, use `write_stdin` with
     `chars:JSON.stringify(["workspace_status",{}])+"\n"`.
     Next send `["create_app",{"file":"…","revision":"…","name":"MyApp"}]`
     with actual values. Use JSON.stringify for edits too. Read until a
     complete reply arrives. To check a tool's arguments, send
     `["schema","interact"]` with the desired tool name.
     Keep the printed source ID. To resume that
     tab later, run `node mcp.mjs SOURCE_ID`. Send `quit` and a newline
     after verification.

If the tab stays missing, check access in that tab and the MCP error.
Report any permission the user needs to grant. Keep the same connection
and draft throughout the task.

## Build and verify

Aim to open the named draft within 30 seconds. Read structuredContent
or parse JSON text. Keep each response's exact file and revision.

1. Read workspace_status. For a new draft call create_app with file,
   revision and name without .x. For existing work use list_apps and
   open_app. Preserve other drafts and examples.
2. Read the selected draft with read_source. Check language_guide and
   ui_guide. Look up only what the requested behavior needs.
3. Build useful behavior with standard controls first. Call apply_edit
   with the current file, revision, a unique find string and replacement.
   For a newly created draft verify its identity and use its exact source
   as find. Verify applied. If unsaved, preserve the in-memory edit.
4. Call build_and_run with the **edited** file and revision, wait:true
   and timeoutMs:5000. On a timeout or pending build poll workspace_status.
   Check running and outputCurrent for the intended revision. Use
   diagnostics and read_output to fix failures in place. Check the effect
   before retrying any edit or action. Preserve the user's changes.
5. For longer work use `report_activity` with `{"text":"Checking controls","state":"working"}`.
   Use `done` when finished. Use inspect_ui and interact
   to exercise each requested behavior through MCP. Verify
   the effects. Leave the app running. In Codex keep the tab with
   `await tab.markDeliverable()` when available. Use Share only when asked.

Continue through the whole request. A probe, a successful build or a
progress update is no reason to stop. If one feature is blocked, name
the missing operation and finish the independent parts in this draft.
Polish layout, legibility and feedback. Avoid unrelated features and
custom drawing when standard widgets do the job.

## Write x2c

Write clear, fast, idiomatic x2c with x2cui. Use small functions, early
returns, named options, two-space indentation and shallow layout blocks.
Use methods, typed collections, indexing, foreach, interpolated strings
and automatic cleanup where they simplify the code.

```x2c
typedef struct Score { int points; } Score;
void Score.add(Score &s, int n) => s.points += n;
// Inside the frame, with Score score = {0} declared before the loop
if (ui.button("Goal")) score.add(1);
ui.text(%"Points $(score.points)");
```

Pass a writable variable directly to a reference parameter. A dot also
accesses a field through one pointer level when x2c knows the layout.
If you reach for `->`, pointer arithmetic or deep nesting, reconsider the
design. Keep necessary low-level operations at the API boundary.

- Use bare icon names, as in `ui.button("Add", icon: plus)`. Quoted
  names render as words. Use `rotate_ccw` for reset. Check contrast in
  the preview. A button's `color` changes its foreground.
- For stronger text use `font: CUI_FONT_MEDIUM` or `ui.heading`.
- For an undo stack, read the last value before calling `history.pop()`.
- `Bytes` already names a pointer type in x2c. For a byte count use a
  64-bit integer with a distinct name such as `ByteCount`.

## iPhone and device access

- Use `ui.viewport_size()` and touch-sized controls. Use ui.request_redraw()
  for animation or ui.request_wakeup(seconds) for timed updates. The pane
  can differ from App.open's requested dimensions.
- For microphone input call `lookup` with `query:"microphone"`.
  The SDK links SDL2 and omits SDL_audio.h. Use the example's declarations.
  Check changing samples, handle waiting and denial, and release on Stop.
  A running app or a permission prompt alone proves no capture.
- Check `lookup` for `devices` in the live IDE. Device Lab uses a separate
  host for camera, location and sensors. File metadata requires SDK picker
  support. When the running SDK provides x2c_device_pick and
  x2c_device_metadata, request metadata from a tap. If directory selection
  is unsupported, offer file selection. Metadata does not grant file contents.
  The x2cui file_picker and file_browser widgets can show app-supplied
  entries. Their default cui_fs_list returns -1 on Wasm, even if the
  native help says "local disk". Neither opens the iPhone Files picker.
  The player's Choose build opens a Wasm program. It cannot feed a guest
  user files. My apps saves source. Runtime files are temporary and apps
  have no network access. For user data, support typed or pasted input
  where practical. Avoid inventing imports, patching the host or faking data.
- Start permission-sensitive actions from a tap. Treat preview, shared
  player and iPhone Home Screen as separate tests. Report only what ran.
