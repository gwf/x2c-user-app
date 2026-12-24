# Build in the public x2c IDE

Use MCP only for IDE work. Open one integrated browser tab and leave
the app running there. Never switch to direct WebMCP, a local build or
a debugging port. Share only on request.

## New clone in Codex

After cloning, start the bundled MCP client and open the IDE together
in one functions.exec call. Replace DIR with the clone path. This works
even if the chat started before the project MCP configuration loaded.

```js
const p = await tools.exec_command({cmd:"node mcp.mjs",workdir:DIR,tty:true,yield_time_ms:1100})
store("sid",p.session_id)
if (!p.output.includes('"ready":true')) { text(p); exit() }
const r = await tools.mcp__codex_app__open_in_codex({target:{type:"browser",url:"https://x2c.build/agent/"},placement:"right"})
const tab = r.structuredContent ?? JSON.parse(r.content[0].text)
if (tab.status==="queued") await tools.mcp__codex_app__navigate_to_codex_page({threadId:tab.threadId})
```

If startup is pending, read the same session until ready, then open the
tab. The client waits for the new source ID. No separate discovery,
setup calls or helper scripts needed. If the panel tool is absent, use
`cua.createBrowserTab("iab","https://x2c.build/agent/",{visible:true})`.
Select **Connect agent** if off. Leave permission prompts to the user.

## Choose the first build

For a simple app with text, inputs or buttons, send **app** directly.
Supply the requested behavior as x2c. The client inserts your declarations
before the frame loop and your statements inside a padded, full-width
column below the title. It creates the named draft, reads the IDE guides,
applies the source with revision checks and builds it. Adapt this example
to the request. Never run the example as a probe.

```js
const app = ["app","Trip","double speed = 4;",`ui.number("speed", speed, 0, 50, label: "Speed", decimals: 2, step: 0.25, width: fill);
ui.text(String.format("Distance in two hours: %.2f", speed * 2), size: 24);
if (ui.button("Clear", disabled: speed == 0)) speed = 0;`]
text((await tools.write_stdin({session_id:load("sid"),chars:JSON.stringify(app)+"\n",yield_time_ms:5000})).output)
```

Use plain labels and the standard theme. Keep results and controls visible
in 360 × 250 points. The preview can be smaller than the requested window.
Use one row for related actions. Buttons support size and width, no height.

```x2c
// With int n = 0; in the state
ui.text(%"Step $n", size: 24, font: CUI_FONT_MEDIUM);
ui.row (width: fill, gap: 8) {
  if (ui.button("Next", variant: primary, width: fill)) n++;
  if (ui.button("Clear", disabled: !n)) n = 0;
}
```

For larger projects, design the app around the user's requirements. Use
`["new","MyApp"]` for a named draft, current source and live guides. Send
`["build",source,steps]` with the complete x2c program. Both paths allow
later edits with `build`. Look up a missing API when you need it.
Skip artwork and custom drawing unless the request needs them.

## Verify and deliver

Send each array as one JSON line in the same session. Read pending
replies with empty input. Keep the same tab. Opening the URL again
can disconnect the MCP source and stop the app.

1. Check `running` and `outputCurrent`. View the temporary PNG at
   `preview` with `view_image`. Check layout and contrast.
2. Send `["test",steps]` to exercise the requested behavior, including
   meaningful boundaries. A step is a button label or a pair containing a
   control ID or label and a value. Use one sequence, for example
   `[["speed",2.5],"Clear",["speed",4]]`. For repeated actions use
   `Array(10).fill("Next")`. Check the returned values and disabled states.
   If a click is unconfirmed, read `["test",[]]` before continuing.
3. Fix any defect with `["build",source,steps]`. Leave the app in a useful
   initial state. Keep the tab with `await tab.markDeliverable()` when
   available. Send `quit` and a newline. Deliver the working app.

For individual APIs use `["describe_component",{"name":"slider"}]` or
`["lookup",{"query":"layout"}]`. For longer work use
`["report_activity",{"text":"Checking controls","state":"working"}]`.

## Existing projects and raw MCP calls

If the client already loaded the project MCP server, use it directly.
Call `webmcp_list_sources` before opening the tab and again after it loads.
Match the new or previously identified source by URL and source ID.
Use `webmcp_list_tools` and pass the exact name for that source, including
suffixes, to `webmcp_call_tool` with `arguments`. Never guess among tabs.
The bundled client also accepts `["tool_name",args]` and `["schema","interact"]`.
To reconnect use `node mcp.mjs SOURCE_ID` with the saved ID.

Read workspace_status. Use create_app for new drafts or list_apps and
open_app to resume. Read source and guides. Use apply_edit with the exact
file, revision and a unique find string. Check applied and unsaved. Pass
the edited revision to build_and_run with wait:true and timeoutMs:5000.
Poll workspace_status if building. Check diagnostics and read_output on
failure. Use inspect_ui and interact to exercise the current build.
Protect user changes. If one feature is blocked, finish the independent
parts and identify the missing operation.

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
