// Codex functions.exec adapter. The persistent Node client owns the MCP connection.
// Pass the clone directory once. Subsequent commands use the saved terminal session.
(async (command, workdir) => {
  let sid = load("x2cSession");
  if (workdir) {
    if (sid) throw Error("An MCP client is already open. Omit the directory.");
    const p = await tools.exec_command({cmd:"node mcp.mjs", workdir, tty:true, yield_time_ms:800});
    sid = p.session_id;
    if (!sid) throw Error(p.output);
    store("x2cSession", sid);
    let log = p.output;
    for (let i = 0; !log.includes('"ready":true') && i < 3; i++) {
      // A blank line is a no-op. Empty terminal reads can wait several
      // seconds even when the client is ready a moment later.
      const r = await tools.write_stdin({session_id:sid, chars:"\n", yield_time_ms:[300,1000,10000][i]});
      log += r.output;
      if (!r.session_id) break;
    }
    if (!log.includes('"ready":true')) throw Error(log || "MCP startup pending");
    const opened = await tools.mcp__codex_app__open_in_codex({
      target:{type:"browser", url:"https://x2c.build/agent/"}, placement:"right"
    });
    if (opened.isError) throw Error(opened.content[0].text);
    const tab = opened.structuredContent ?? JSON.parse(opened.content[0].text);
    if (tab.status === "queued") await tools.mcp__codex_app__navigate_to_codex_page({threadId:tab.threadId});
  }
  if (!sid) throw Error("Supply the clone directory on the first call.");
  const chars = command === "quit" ? "quit\n" : command ? JSON.stringify(command) + "\n" : "";
  const r = await tools.write_stdin({session_id:sid, chars, max_output_tokens:20000,
    yield_time_ms:["app","build"].includes(command?.[0]) ? 5000 : 1200});
  if (!r.session_id) store("x2cSession", null);
  let result;
  for (const line of r.output.trim().split(/\r?\n/)) {
    if (!line) continue;
    try { result = JSON.parse(line); }
    catch { text(line); continue; }
    if (result.sourceId) store("x2cSourceId", result.sourceId);
    if (result.source) store("x2cSource", result.source);
    if (result.preview) store("x2cPreview", result.preview);
    text(result);
  }
  if ((!result || (result.sourceId && !result.resumed)) && r.session_id) text("Reply pending. Call again with no arguments.");
  return result;
})
