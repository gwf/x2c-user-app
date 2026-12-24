// For a clone made inside an already-running agent session. Start the same
// MCP server as a client that loaded .mcp.json at startup. Keep it alive
// between commands so it can own the relay when this is the first client.
import {drafts} from './draft.mjs';
import {spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createInterface} from 'node:readline';
import {setTimeout as delay} from 'node:timers/promises';

const config = JSON.parse(readFileSync(new URL('.mcp.json', import.meta.url)));
const {command, args} = config.mcpServers['x2c-ide'];
const server = spawn(command, args, {stdio:['pipe','pipe','inherit']});
const messages = createInterface({input:server.stdout})[Symbol.asyncIterator]();
let id = 0;
function send(message) {
  server.stdin.write(JSON.stringify({jsonrpc:'2.0', ...message}) + '\n');
}

// Only one request is in flight. Tool-list notifications can arrive between
// replies, so resolve the actual tool name for this tab on every call.
async function request(method, params) {
  send({id:++id, method, params});
  for (;;) {
    const {value, done} = await messages.next();
    if (done) throw Error('MCP server exited');
    const reply = JSON.parse(value);
    if (reply.method === 'ping') send({id:reply.id, result:{}});
    if (reply.method || reply.id !== id) continue;
    if (reply.error) throw Error(reply.error.message);
    return reply.result;
  }
}

async function call(name, args = {}) {
  const result = await request('tools/call', {name, arguments:args});
  if (result.isError) throw Error(result.content[0].text);
  return result.structuredContent ?? JSON.parse(result.content[0].text);
}

const sources = async () => (await call('webmcp_list_sources')).sources.filter(
  s => s.origin === 'https://x2c.build' && s.url === 'https://x2c.build/agent/');
const print = value => console.log(JSON.stringify(value));

let sourceId = process.argv[2];
async function ide(name, args = {}, schema = false) {
  const {tools} = await call('webmcp_list_tools');
  // In shared relay mode even originalName can contain the tab suffix.
  const tool = tools.find(t => t.sources.length === 1 && t.sources[0].sourceId === sourceId &&
    (t.name === name || t.name === name + '_' + t.sources[0].tabId.slice(0, 4)));
  if (!tool) throw Error('No ' + name + ' on the selected MCP source. Check the tab.');
  if (schema) return {description:tool.description, inputSchema:tool.inputSchema};
  return call('webmcp_call_tool', {name:tool.name, arguments:args});
}
const session = drafts(ide);

try {
  await request('initialize', {protocolVersion:'2025-11-25', capabilities:{},
    clientInfo:{name:'x2c-user-app', version:'1'}});
  send({method:'notifications/initialized'});
  const before = new Set((await sources()).map(s => s.sourceId));
  if (sourceId && !before.has(sourceId)) throw Error('That IDE source is no longer connected.');
  async function select() {
    const deadline = performance.now() + 15000;
    let interval = 50;
    do {
      const tabs = (await sources()).filter(s => !before.has(s.sourceId));
      if (tabs.length > 1) throw Error('Several new IDE tabs connected. Cannot select one safely.');
      if (tabs.length === 1 && tabs[0].toolCount > 0) return tabs[0].sourceId;
      await delay(interval);
      interval = Math.min(250, interval * 2);
    } while (performance.now() < deadline);
    throw Error('No new MCP source. Check Connect agent and the browser permission for local access.');
  }
  // Raw input avoids terminal line-length limits for multiline x2c edits.
  if (process.stdin.isTTY) process.stdin.setRawMode(true);
  const input = createInterface({input:process.stdin, terminal:false});
  print({ready:true, existing:[...before], sourceId});
  for await (const line of input) {
    if (line === 'quit') break;
    if (!line.trim()) continue;
    try {
      const [command, args = command === 'test' ? [] : {}, ...rest] = JSON.parse(line);
      const name = command === 'schema' ? args : command;
      if (!sourceId) {
        sourceId = await select();
        print({sourceId});
      }
      if (command === 'app') print(await session.app(args, ...rest));
      else if (command === 'new') print(await session.create(args));
      else if (command === 'build') print(await session.build(args, ...rest));
      else if (command === 'test') print(await session.test(args));
      else print(await ide(name, args, command === 'schema'));
    } catch (error) {
      print({error:error.message});
    }
  }
  input.close();
} finally {
  if (process.stdin.isTTY) process.stdin.setRawMode(false);
  session.close();
  server.stdin.end();
}
