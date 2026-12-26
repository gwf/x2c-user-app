# Start in the public x2c IDE

Use the normal MCP adapter for IDE authoring, testing and delivery. When MCP lacks a necessary operation, use the corresponding normal IDE control for an authorized reload, run, export or share. Keep the same project and preserve its drafts. Do not substitute direct WebMCP, local builds, debug ports, custom bridges or modified exports. Share only on request. Leave permission grants to the user.

## New clone in Codex

The complete start path for new apps is here and in `codex.js`.
Read both together. The adapter uses the bundled
MCP client and opens https://x2c.build/agent/ with `open_in_codex`.
It handles the relay, new tab selection, source revisions and replies.
Use it directly. Leave individual API lookups and client internals for
a specific missing capability or error.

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
For related values use a single readable line with units. Put related
buttons in one row. Use default sizes and plain labels for small utilities.
A button has no height option. Use `String.format("%.2f", value)` for fixed decimals.

```x2c
// With int n = 0, stride = 2; in the state
ui.text(%"Steps $n    Distance $(n * stride) m", size: 22);
ui.row (width: fill, gap: 8) {
  if (ui.button("Next", variant: primary, width: fill)) n++;
  if (ui.button("Clear", disabled: !n)) n = 0;
}
```

For larger projects, plan around the request. Start with
`await eval(load("ide"))(["new","MyApp",["collections","Ui.search"]],dir)`.
Use a valid draft name (letter first, then letters, digits or underscores,
32 characters max). Replace the optional list with just the missing APIs.
The reply includes the draft, guides and requested help. Build the requested
behavior with `["build",source,steps]`. Use diagnostics to guide further lookups.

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

## Additional APIs and devices

Write idiomatic x2c with two-space indentation, shallow blocks, methods,
collections and interpolated strings. If you reach for `->` or pointer
arithmetic, check for a higher-level x2c API first. Preserve user changes.

For growable records use `$array.of`. For keyed totals use `$map.of`.
Include `devices` or `microphone` in the draft request for live SDK support.
For selected files and folders see [the metadata example](examples/device-files.x).
Use [the reference](docs/REFERENCE.md) for specific questions.
Verify actual device data and handle denial or unsupported features.
