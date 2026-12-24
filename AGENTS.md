# Build x2c apps in the public IDE

For an app request, work in the user's visible **integrated browser** at
https://x2c.build/ide/ from first edit through handoff. The IDE is the
workspace. No shell setup, MCP server installation, private checkout,
separate Chrome, localhost, headless copy or standalone prototype is needed.

## Start immediately

1. Reuse the requested IDE tab. For a new app, open the IDE in this
   chat with the Codex app tool `open_in_codex` first.

   ```js
   {target:{type:"browser",url:"https://x2c.build/ide/"},placement:"right"}
   ```

   A background chat can return `queued` and have no browser yet. If the
   user wants the work shown in this chat, show this chat once with
   `navigate_to_codex_page` using that result's threadId. Then in cua_repl:

   ```js
   let tab = await cua.getTab({url:"https://x2c.build/ide/"}, {browser:"iab"})
   ```

   If the panel tool is absent, use `cua.createBrowserTab("iab",
   "https://x2c.build/ide/", {visible:true})` instead. Bindings are per
   chat. Do not search the desktop, change settings or install plugins.

2. If the IDE shows **Connect agent** and access is off, click it in that
   tab. This enables IDE editing and running. Leave OS and device permission
   prompts to the user. WebMCP belongs to the tab. Use its current tool
   names, including any suffix. In the next browser calls use this helper.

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

3. Aim to have the requested draft open within 30 seconds. Use its actual
   name without .x. For existing work use list_apps and open_app. Preserve
   other drafts and examples. Keep each cua_repl call to four or fewer
   WebMCP operations, including tests in loops. A large batch can stall
   the browser for five minutes and lose all REPL variables.

   ```js
   let made = await ide("create_app", {...target(ws), name:"MyApp"})
   if (made.error) throw Error(made.error)
   let src = await ide("read_source")
   nodeRepl.write([src, await ide("language_guide"), await ide("ui_guide")])
   ```

4. Build the first useful behavior with standard controls before exploring
   custom drawing or polish. Look up only what that behavior needs.
   For the new draft, set `code` to your x2c source and run:

   ```js
   if (src.file !== made.file || src.revision !== made.revision) throw Error("Recheck draft")
   let edit = await ide("apply_edit", {...target(src),find:src.source,replacement:code})
   if (!edit.applied) throw Error(JSON.stringify(edit))
   let run = await ide("build_and_run", {...target(edit),wait:true,timeoutMs:5000})
   nodeRepl.write(run)
   ```

   A slow build can outlast the browser call. On timedOut, a transport
   error or a pending build, poll workspace_status. Never restart blindly.
   Check the intended file, revision, running and outputCurrent. Use
   diagnostics and read_output to fix errors in place. Read the current
   source for further edits.

## Stay with the user

Refresh `page.kit = await bridge.fetchTools()` each turn, after a launch
or navigation, and on a stale registration. Update the property so the
helper sees it.
If the REPL resets, bind the same tab and recreate the helper. Re-read
source before retrying a change. Keep user edits. If the effect is
uncertain, check before repeating it. If WebMCP is unavailable, use the
editor and Run controls in **the same visible tab**. Keep the app open
with `await tab.markDeliverable()`.

Use report_activity for longer work. Exercise the requested behavior with
inspect_ui and interact or the visible preview. Check each effect. Keep
each test small enough for the four-operation budget above.

Continue through the whole request. A probe, a successful build or a
progress update is no reason to stop. If one feature is blocked, name
the missing operation and keep building the independent parts in this
draft. Polish the layout, legibility and feedback. Avoid unrelated features
and custom rendering when the standard widgets do the job. Use the IDE's
built-in Share when requested. Never invent a delivery URL.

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
- For microphone input use `await ide("lookup",{query:"microphone"})`.
  The SDK links SDL2 and omits SDL_audio.h. Use the example's declarations.
  Check changing samples, handle waiting and denial, and release on Stop.
  A running app or a permission prompt alone proves no capture.
- Device Lab uses a separate browser host for camera, file/photo pickers,
  conditional directory selection, location and motion. These are not
  general guest imports in the public IDE. Device Lab checks file metadata.
  Folder selection depends on showDirectoryPicker. Check the live guide.
  The x2cui file_picker and file_browser widgets can show app-supplied
  entries. Their default cui_fs_list returns -1 on Wasm, even if the
  native help says "local disk". Neither opens the iPhone Files picker.
  The player's Choose build opens a Wasm program. It cannot feed a guest
  user files. My apps saves source. Runtime files are temporary and apps
  have no network access. For user data, support typed or pasted input
  where practical. Avoid inventing imports, patching the host or faking data.
- Start permission-sensitive actions from a tap. Treat preview, shared
  player and iPhone Home Screen as separate tests. Report only what ran.
