// Line-oriented MCP client for a session that cloned this project.
import {createInterface} from 'node:readline';
import {connect, invoke, close} from './client/relay.mjs';
import {drafts} from './client/draft.mjs';

const print = value => console.log(JSON.stringify(value));
let sourceId = process.argv[2];
const ide = (...args) => invoke(sourceId, ...args);
const session = drafts(ide);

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
      if (!sourceId) {
        sourceId = await select();
        print({sourceId});
      }
      if (command === 'app') print(await session.app(args, ...rest));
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
