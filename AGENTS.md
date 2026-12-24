# Build apps in the public x2c IDE

Use https://x2c.build/ide/ as the visible workspace from first edit through
handoff. Prefer the project's **x2c-ide MCP** connection. It forwards the
page's WebMCP tools. Work in one tab. No local project build, extra browser,
debugging port or separate prototype is needed.

## Start immediately

1. Combine source discovery and opening the IDE in one call when possible.
   Call `webmcp_list_sources` before opening a new tab if available.
   In Codex look for `tools.mcp__x2c_ide__webmcp_list_sources`.
   Keep the existing source IDs so you can exclude other sessions.
   Reuse a tab the user specified.
2. For a new app open the public IDE in the integrated browser. In Codex
   use `open_in_codex` with
   `{target:{type:"browser",url:"https://x2c.build/ide/"},placement:"right"}`.
   If queued and the user wants the app shown here, show this chat once
   with `navigate_to_codex_page` using the returned threadId. If the panel
   tool is absent, use `cua.createBrowserTab("iab","https://x2c.build/ide/",{visible:true})`.
   In a client without an integrated browser use the user's visible IDE or
   open it with `webmcp_open_page` if appropriate.
3. If access is off in the requested IDE, select **Connect agent** for
   this task. Leave browser, local network and device permissions to the
   user. Shared source links need separate approval.
4. Once the IDE is ready, call `webmcp_list_sources` again. Match the new
   or requested source by origin and ID. The relay can report the same URL for every
   tab. If several sources appeared, use direct WebMCP in your tab.
   Call `webmcp_list_tools` and keep only names whose `sources` match
   that `sourceId`, including suffixes. Use direct MCP tools or the stable
   dispatcher `webmcp_call_tool`. For a single tab the first call is
   `{"name":"workspace_status","arguments":{}}`. Read structuredContent or
   parse JSON text before using file and revision. If a tab joins or
   disconnects, refresh the names. Never guess among multiple sources.
5. If MCP cannot reach the right tab, skip repeated polling. Use direct WebMCP
   in **that same tab** below. Avoid installing anything, changing settings,
   searching the desktop or opening a different browser. If the IDE shows
   **Update ready**, check which tools this tab offers. Keep other tabs open.

## Build and verify

Aim to open the named draft within 30 seconds. Use the same operations
over either connection. Keep each response's exact file and revision.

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
5. Use report_activity during longer work. Use inspect_ui and interact
   or the visible preview to exercise each requested behavior. Verify
   the effects. Leave the app running. In the integrated browser keep the
   tab with `await tab.markDeliverable()`. Use built-in Share only when asked.

Continue through the whole request. A probe, a successful build or a
progress update is no reason to stop. If one feature is blocked, name
the missing operation and finish the independent parts in this draft.
Polish layout, legibility and feedback. Avoid unrelated features and
custom drawing when standard widgets do the job.

## Direct WebMCP fallback in Codex

In cua_repl, bind the intended tab and fetch its tools in one call.
If this session has one matching tab, use
`let tab = await cua.getTab({url:"https://x2c.build/ide/"},{browser:"iab"})`.
Limit each cua_repl call to four WebMCP operations, including loops.
Larger batches can stall the browser and lose the REPL state.

   ```js
   let bridge = await tab.capabilities.get("webmcp")
   let page = {kit:await bridge.fetchTools()}
   let ide = async (name, args={}) => {
     const kit = page.kit
     const names = [...kit.description().matchAll(/"name"\s*:\s*"([^"]+)"/g)].map(m=>m[1])
     const id = names.find(n=>n===name || n.startsWith(name+"__"))
     if (!id) throw Error("Refresh IDE tools: "+name)
     const r = await kit.call(id, args, {timeoutMs:45000})
     return typeof r === "string" ? JSON.parse(r) : r
   }
   let target = s => {
     if (!s?.file || !s.revision) throw Error("Read current file and revision")
     return {file:s.file, revision:s.revision}
   }
   let ws = await ide("workspace_status")
   nodeRepl.write(ws)
   ```

For a new app, substitute the requested name and check the result.

   ```js
   let made = await ide("create_app", {...target(ws), name:"MyApp"})
   if (made.error) throw Error(made.error)
   let src = await ide("read_source")
   nodeRepl.write([src, await ide("language_guide"), await ide("ui_guide")])
   ```

Set `code` to the x2c source and run the first edit.

   ```js
   if (src.file !== made.file || src.revision !== made.revision) throw Error("Recheck draft")
   let edit = await ide("apply_edit", {...target(src),find:src.source,replacement:code})
   if (!edit.applied) throw Error(JSON.stringify(edit))
   nodeRepl.write(await ide("build_and_run", {...target(edit),wait:true,timeoutMs:5000}))
   ```

Refresh `page.kit = await bridge.fetchTools()` each turn, after launch or
navigation, and on stale registration. If the REPL resets, bind the same
tab and recreate the helper. If WebMCP is unavailable use the visible
editor and Run controls in that tab.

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
