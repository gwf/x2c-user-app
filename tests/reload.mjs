import assert from 'node:assert/strict';
import test from 'node:test';
import {snapshot} from '../client/reload.mjs';

const file = 'local/Plan/main.x';
function tab(revision, overrides = {}) {
  const text = {'Plan/main.x':'app', 'Plan/model.x':'helper', 'lib/unit.x':'shared', 'Other/main.x':'other', ...overrides};
  return async (name, args) => {
    if (name === 'list_files') return {file, revision, files:Object.keys(text).map(path => ({
      path, project:path.split('/')[0], selected:'local/' + path === file
    }))};
    if (name === 'read_source') return {file, revision, source:text['Plan/main.x']};
    assert.equal(name, 'read_file');
    assert.equal(args.file, file);
    assert.equal(args.revision, revision);
    return {file, revision, source:text[args.path]};
  };
}

test('resume checks the selected project and shared helpers against the new revision', async () => {
  const saved = await snapshot(tab('before'));
  assert.deepEqual([...saved.files.keys()], ['Plan/main.x','Plan/model.x','lib/unit.x']);
  const fresh = await snapshot(tab('after', {'Other/main.x':'updated'}), saved);
  assert.equal(fresh.read.revision, 'after');
  for (const path of saved.files.keys())
    await assert.rejects(snapshot(tab('after', {[path]:'edited'}), saved), /File changed/);
});

test('refuse an unsaved workspace and a revision change during the read', async () => {
  await assert.rejects(snapshot(async () => ({unsaved:true})), /Save/);
  const current = tab('before');
  await assert.rejects(snapshot((name,args) => name === 'read_source'
    ? tab('after')(name) : current(name,args)), /Draft changed/);
});
