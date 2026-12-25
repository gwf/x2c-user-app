# IDE and x2c reference

## Bundled client

The bundled client groups the IDE calls into these commands.

| Command | Result |
| --- | --- |
| `["app","MyApp",state,body]` | Create and run a simple app with your x2c declarations and frame statements |
| `["new","MyApp",["collections","Ui.search"]]` | A draft, source and guides, with help for an optional list of up to eight names |
| `["build",source,steps]` | A guarded edit, a build, and the observed results of the steps |
| `["test",steps]` | Another sequence of interactions with the running revision |

For simple controls, `app` supplies the window, loop, title and column.
It returns the complete editable x2c program. For custom layouts, device
access or more complex behavior, start with `new` and send a full program
with `build`. Both paths use the same revision checks and MCP tools.

Pick the APIs your design needs. For a file browser, include `devices`
and `collections`. For custom drawing, request `canvas` and the drawing
methods you use. Read `help.results` in order. Reuse the supplied examples
and signatures. If a name is missing, use a single focused search.
The bundled client also accepts `["lookup",{"query":["Ui.row","Ui.slider"]}]`.
On IDEs with string-only lookup the client requests each name in turn.

Send JSON arrays one per line. Use a button label for a press and a
label or ID paired with a value for an input change. Each result shows
the controls and text after the action. Check those against what you
expected. The preview image is temporary. Send `quit` to end the client.
The app stays open. See [AGENTS.md](../AGENTS.md) for examples and individual
MCP calls.

## Export a compiled app locally

After testing the app, read `workspace_status` and verify the selected
file and revision. The inspected executable needs the IDE. Make a
separate normal build of the same revision before exporting.

1. Send `["build_and_run",{"file":"local/Plan/main.x","revision":"REV","inspect":false,"wait":true}]`
   with the actual file and revision. If still building, poll `workspace_status`.
2. Check `running`, `outputCurrent`, `inspect:false` and the build attempt.
3. Send `["export_html",{"file":"local/Plan/main.x","revision":"REV","attempt":2},"Plan.html"]`
   with those exact values. Choose a new file. The client returns the
   path and byte count. The IDE keeps running the normal build.

The standalone HTML includes the executable, browser runtime and notices.
It excludes workspace source and saved app data. No upload occurs.
Raw MCP clients can call `export_html` with just the build identifiers
and save the returned `html` string as UTF-8. Run again with inspection
enabled to use `inspect_ui`.

## Existing projects and raw MCP calls

If the client already loaded the project MCP server, use it directly.
Call `webmcp_list_sources` before opening the tab and again after it loads.
Match the new or previously identified source by URL and source ID.
Use `webmcp_list_tools` and pass the exact name for that source, including
suffixes, to `webmcp_call_tool` with `arguments`. Never guess among tabs.
The bundled client also accepts `["tool_name",args]` and `["schema","interact"]`.
To reconnect use `node mcp.mjs SOURCE_ID` while that ID is still connected.

### Reload a saved project after an IDE update

1. Select a saved local source file. Send `["prepare_reload"]` in the
   current client. Wait for `prepared:true` and check the reported paths.
2. Keep the client running. Reload just that tab. Avoid opening other IDE
   tabs during the reload.
3. Send `["resume"]`. The client waits for the old ID to disappear and
   exactly one new IDE source. It reopens the saved file if necessary,
   compares the project and visible shared sources, then returns the new
   source ID and revision. Use the fresh revision for raw calls. Rebuild
   explicitly. The client never repeats edits or starts a build on resume.

If the tab disconnects after preparation, follow step 3 when it returns.
If the client reports several new tabs or different files, it stays paused.
Check the tab and files before trying again. If you lost the original
connection before preparation, identify the tab by disconnecting and
reconnecting **Connect agent** in that tab and comparing MCP source lists.
Reconnect by the confirmed ID. Read the files again before editing.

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

### Growable records and keyed totals

Declare the types at file scope. The arrays grow on `push`. Keep an index
across pushes and read `rows[i]` when needed. Resizing can move the data.

```x2c
typedef struct Sale { String shop; uint64_t cents; } Sale;
$array.of(Sales, Sale);
$map.of(Revenue, String, uint64_t);

static uint64_t busiestShopSales(Sales rows) {
  auto Revenue totals = Revenue.new();
  uint64_t highest = 0;
  foreach (Sale row in rows) {
    totals[row.shop] += row.cents;
    if (totals[row.shop] > highest) highest = totals[row.shop];
  }
  return highest;
}
```

```x2c
// In main, before the frame loop
auto Sales rows = Sales.new();
rows.push((Sale){"North", 725});
rows.push((Sale){"West", 850});
rows.push((Sale){"North", 250});
uint64_t best = busiestShopSales(rows); // 975 cents
```

The map is released when the function returns. The rows live through
the frame loop. Reuse the collection with `rows.clear()`. Recompute totals
when data changes.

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
  See [device-files.x](../examples/device-files.x) for a complete example.
  It isolates packet decoding in one helper, copies each UTF-8 path with
  `String.new_len` before the next poll, and keeps 64-bit sizes in a typed array.
  Adapt it to the requested app. A picker prompt alone proves no data arrived.
  The x2cui file_picker and file_browser widgets can show app-supplied
  entries. Their default cui_fs_list returns -1 on Wasm, even if the
  native help says "local disk". Neither opens the iPhone Files picker.
  The player's Choose build opens a Wasm program. It cannot feed a guest
  user files. My apps saves source. Runtime files are temporary and apps
  have no network access. For user data, support typed or pasted input
  where practical. Avoid inventing imports, patching the host or faking data.
- Start permission-sensitive actions from a tap. Treat preview, shared
  player and iPhone Home Screen as separate tests. Report only what ran.
