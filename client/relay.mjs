import {spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createInterface} from 'node:readline';
import {setTimeout as delay} from 'node:timers/promises';

const config = JSON.parse(readFileSync(new URL('../.mcp.json', import.meta.url)));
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

export const sources = async () => (await call('webmcp_list_sources')).sources.filter(
  s => s.origin === 'https://x2c.build' && s.url === 'https://x2c.build/agent/');
export async function invoke(sourceId, name, args = {}, schema = false) {
  const {tools} = await call('webmcp_list_tools');
  // In shared relay mode even originalName can contain the tab suffix.
  const tool = tools.find(t => t.sources.length === 1 && t.sources[0].sourceId === sourceId &&
    (t.name === name || t.name === name + '_' + t.sources[0].tabId.slice(0, 4)));
  if (!tool) throw Error('No ' + name + ' on the selected MCP source. Check the tab.');
  if (schema) return {description:tool.description, inputSchema:tool.inputSchema};
  // Older IDEs accept only a string. Resolve the tab once for the entire request.
  if (name === 'lookup' && Array.isArray(args.query) && tool.inputSchema.properties.query.type === 'string') {
    const results = [];
    for (const query of args.query) {
      const reply = await call('webmcp_call_tool', {name:tool.name, arguments:{query}});
      results.push({query, ...reply});
    }
    return {results};
  }
  return call('webmcp_call_tool', {name:tool.name, arguments:args});
}
export function close() {
  server.stdin.end();
}

export async function connect(sourceId) {
  await request('initialize', {protocolVersion:'2025-11-25', capabilities:{},
    clientInfo:{name:'x2c-user-app', version:'1'}});
  send({method:'notifications/initialized'});
  const before = new Set((await sources()).map(s => s.sourceId));
  if (sourceId && !before.has(sourceId)) throw Error('That IDE source is no longer connected.');
  async function select(excluded = before, previous) {
    const deadline = performance.now() + 15000;
    let interval = 50;
    do {
      const connected = await sources();
      const tabs = connected.filter(s => !excluded.has(s.sourceId));
      if (tabs.length > 1) throw Error('Several new IDE tabs connected. Cannot select one safely.');
      if (tabs.length === 1 && tabs[0].toolCount > 0 && !connected.some(s => s.sourceId === previous))
        return tabs[0].sourceId;
      await delay(interval);
      interval = Math.min(250, interval * 2);
    } while (performance.now() < deadline);
    throw Error('No new MCP source. Check Connect agent and the browser permission for local access.');
  }
  return {before, select};
}
