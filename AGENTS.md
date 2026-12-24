# Start in the public x2c IDE

Use MCP only for IDE work. Leave the requested app running in one
integrated tab. Never switch to direct WebMCP, a local build or a debug
port. Share only on request.

## New clone in Codex

Read this file and `codex.js` together. The adapter uses the bundled
MCP client and opens https://x2c.build/agent/ with `open_in_codex`.
It handles the relay, new tab selection, source revisions and replies.
You don't need to discover tools, check versions or write client code.

For a trusted clone, after reviewing `codex.js`, load that committed
adapter and build in **one functions.exec call**. If you saved its text
during review, use the saved text. Replace the path, name and x2c code
below with the actual request. Never run a sample as a probe.

```js
const dir = "outputs/Trip"
store("ide",(await tools.exec_command({cmd:"git show HEAD:codex.js",workdir:dir})).output)
await eval(load("ide"))(["app","Trip","double speed = 4;",`ui.number("speed", speed, 0, 50, label: "Speed", decimals: 2, step: 0.25, width: fill);
ui.text(String.format("Two hours: %.2f km", speed * 2), size: 24);
if (ui.button("Clear", disabled: speed == 0)) speed = 0;`],dir)
```

For simple controls, `["app",name,state,body]` takes ordinary x2c. It puts
the declarations before the frame loop and the statements in a column
under the title. Include all requested behavior in this call. Use plain
labels and standard controls. Keep the layout within 360 × 250 points.
Use short rows and readable numbers. A button supports width and size,
no height. Use `String.format("%.2f", value)` for fixed decimals.

```x2c
// With int n = 0; in the state
ui.text(%"Step $n", size: 24, font: CUI_FONT_MEDIUM);
ui.row (width: fill, gap: 8) {
  if (ui.button("Next", variant: primary, width: fill)) n++;
  if (ui.button("Clear", disabled: !n)) n = 0;
}
```

For larger projects, plan the design around the request. Start with
`await eval(load("ide"))(["new","MyApp"],dir)` for the draft and live
guides. Then send `["build",source,steps]` with the full x2c program.
Use the same command to refine either kind of app.

## Verify and deliver

- Pass the directory only on the first call. Read pending replies with
  `await eval(load("ide"))()`. Keep the same tab. Reopening its URL can
  stop the app. Select **Connect agent** if off. Leave grants to the user.
- Check `running` and `outputCurrent`. View `load("x2cPreview")` with
  `view_image`. The complete source returned by app is in `load("x2cSource")`.
- Use `await eval(load("ide"))(["test",steps])` to verify the behavior
  and boundaries. Steps are button labels or input ID and value pairs.
  Examples include `[["speed",2.5],"Clear",["speed",4]]` and
  `Array(10).fill("Next")`. Check returned values and disabled states.
  If a click is unconfirmed, read `["test",[]]` before continuing.
- Correct specific defects. Once the request works and fits, deliver it.
  Skip optional art and further API research. Leave a useful initial state.
  Keep the tab with `await tab.markDeliverable()` when available.
  End with `await eval(load("ide"))("quit")`.

Use `["describe_component",{"name":"slider"}]` or
`["lookup",{"query":"layout"}]` only for missing APIs. For longer work
use `["report_activity",{"text":"Checking controls","state":"working"}]`.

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
