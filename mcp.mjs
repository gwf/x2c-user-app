// Line-oriented MCP client for a session that cloned this project.
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createInterface} from 'node:readline';
import {connect, invoke, sources, close} from './client/relay.mjs';
import {snapshot} from './client/reload.mjs';
import {drafts} from './client/draft.mjs';

const print = value => console.log(JSON.stringify(value));
let sourceId = process.argv[2];
const ide = (...args) => invoke(sourceId, ...args);
const session = drafts(ide);
let pending;

try {
  const {before, select} = await connect(sourceId);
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
      if (command === 'resume') {
        if (!pending) throw Error('Use prepare_reload before reloading the tab.');
        const next = await select(pending.ids, sourceId);
        const {read} = await snapshot((...args) => invoke(next, ...args), pending);
        session.resume(read);
        sourceId = next;
        pending = undefined;
        print({resumed:true, sourceId, file:read.file, revision:read.revision});
        continue;
      }
      if (pending) throw Error('Reload the saved tab and use resume before continuing.');
      if (!sourceId) {
        sourceId = await select();
        print({sourceId});
      }
      if (command === 'prepare_reload') {
        const ids = new Set((await sources()).map(s => s.sourceId));
        if (!ids.has(sourceId)) throw Error('The selected IDE tab has already disconnected.');
        pending = {ids, ...await snapshot(ide)};
        print({prepared:true, file:pending.read.file, paths:[...pending.files.keys()]});
      }
      else if (command === 'export_html') {
        const [path] = rest;
        if (typeof path !== 'string' || !/\.html$/i.test(path))
          throw Error('Supply a new local .html path after the file, revision and attempt.');
        const {html, file, revision, attempt, error} = await ide(command, args);
        if (error) throw Error(error);
        if (file !== args.file || revision !== args.revision || attempt !== args.attempt ||
            typeof html !== 'string' || !html.startsWith('<!doctype html>'))
          throw Error('The IDE did not return HTML for the requested build.');
        writeFileSync(path, html, {flag:'wx'});
        print({file, revision, attempt, path:resolve(path), bytes:Buffer.byteLength(html)});
      }
      else if (command === 'app') print(await session.app(args, ...rest));
      else if (command === 'new') print(await session.create(args, ...rest));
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
  close();
}
