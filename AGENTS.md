# Build in the public x2c IDE

Use **MCP only** for IDE operations. Work in one visible integrated tab at
https://x2c.build/agent/ and leave the requested app running there.
Use the browser for opening the tab, Connect agent and handoff. Never
switch to direct WebMCP, local builds or a debugging port.

For a small app with text, inputs or buttons, go straight from `new` to
`build`. Use the frame from `new` and the controls below. Put the complete
requested behavior and its checks in that first build. No preliminary
API survey, probes, client wrappers or starter implementation review.
If a required capability is missing here, look up just that capability.

Use spacing, alignment and type to make a clear layout. Use the standard
theme and plain labels. Skip icon searches, canvas art and custom drawing
unless the request needs them. Keep the main controls and results visible
in 360 × 250 points. The preview can be smaller than the requested window.

## New app from a clone made in this chat

1. In the clone start `node mcp.mjs` with `tty:true, yield_time_ms:1000`.
   Keep its session ID. Wait for `"ready":true` before opening the tab.
   This is the bundled MCP client. Use its commands below directly.
2. In Codex call `open_in_codex` with
   `{target:{type:"browser",url:"https://x2c.build/agent/"},placement:"right"}`.
   If queued, save the returned threadId and call `navigate_to_codex_page` with it.
   Do both in one tool call. If the panel tool is absent, use
   `cua.createBrowserTab("iab","https://x2c.build/agent/",{visible:true})`.
   Select **Connect agent** if off. Leave permission prompts to the user.
3. Send `["new","MyApp"]` with the requested name. It binds the new
   source ID, creates a named draft and returns the source and live guides.
   No separate setup, guide calls or client code needed. Keep the IDE visible.
4. Send `["build",code,steps]` with the **complete x2c source string** and
   a short sequence of actions. This edits only the new draft, builds the
   edited revision, runs it and reads back the UI after each action.
   It returns a temporary PNG path in `preview`. View it with `view_image`.
5. Check `running`, `outputCurrent`, the actual values and layout. If needed
   fix the specific defect with another build. Use `["test",steps]` for
   more checks without rebuilding. Do not retry unconfirmed actions blindly.
   Leave the app at a useful initial state. Keep the tab with
   `await tab.markDeliverable()` when available. Send `quit` and a newline.

Send each array with `write_stdin` in that same session. In functions.exec
replace ID with the session ID.

```js
text((await tools.write_stdin({session_id:ID, chars:JSON.stringify(["new","MyApp"])+"\n", yield_time_ms:1200})).output)
```

Use about 5000 ms for a build. If the reply is pending, check that the
existing IDE is visible and read the same session with empty input.
If the preview is in the background, show the same thread with
`navigate_to_codex_page({threadId})`. Do not open its URL again. Reloading
disconnects the selected MCP source and stops the running app.
If a step is unconfirmed, use `["test",[]]` to check the settled state
before continuing. A late click may have taken effect.

A step is a button label or a pair containing a control ID or label and a value.
Examples of step arrays include `["Next","Clear"]`
and `[["speed",2.5],["speed",1]]`. For repeated actions pass
`Array(10).fill("Next")` as steps in one request. Use a short sequence
that exercises the requested behavior, including meaningful boundaries.
Check expectations against the returned text and controls. Avoid repeating
a full test after it passes.

## First build

Keep state before the frame loop. Place these controls inside the frame.
Adapt them to the request. Once the app fits and the requested behavior
works, deliver it. Do not stop at a plan or a probe.

```x2c
// Declare double speed = 1; and int n = 0; before the frame loop.
ui.column (width: fill, pad: 12, gap: 8) {
  ui.text(%"Step $n", size: 24, font: CUI_FONT_MEDIUM);
  ui.number("speed", speed, 0, 50, label: "Speed", decimals: 2, step: 0.25, width: fill);
  ui.row (width: fill, gap: 8) {
    if (ui.button("Next", variant: primary, size: CUI_SIZE_LG, width: fill)) n++;
    if (ui.button("Clear", disabled: !n)) n = 0;
  }
}
```

Use the options shown above. Button size is `CUI_SIZE_SM`, `CUI_SIZE_MD`
or `CUI_SIZE_LG`. Buttons have no `height` option.
Match displayed numeric precision to the calculation. For fixed decimals,
use `ui.text(String.format("Speed %.2f", speed));`. Keep display formatting
separate from the numeric value. For APIs missing from the guides,
use `["describe_component",{"name":"slider"}]` or `["lookup",{"query":"layout"}]`.
For longer work use `["report_activity",{"text":"Checking controls","state":"working"}]`.
Share only on request.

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
