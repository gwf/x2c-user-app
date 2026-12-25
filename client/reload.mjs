// Keep the before-reload text in this process. Compare it before adopting
// a new source ID, even when the new tab starts on the default example.
export async function snapshot(ide, saved) {
  let list = await ide('list_files');
  if (list.unsaved || list.error) throw Error(list.error || 'Save the workspace before reloading.');
  if (saved && list.file !== saved.read.file) {
    const path = saved.read.file.slice(6);
    if (list.running || list.building || !list.files.some(f => f.path === path))
      throw Error('Check the reloaded tab and select ' + saved.read.file);
    const opened = await ide('open_file', {file:list.file, revision:list.revision, path});
    if (opened.error) throw Error(opened.error);
    list = await ide('list_files');
  }
  const {file, revision} = list;
  const selected = list.files?.find(f => f.selected && 'local/' + f.path === file);
  if (!selected || !revision || list.unsaved || (saved && file !== saved.read.file))
    throw Error('Select the saved local file before continuing.');
  const files = new Map();
  for (const {path, project} of list.files) {
    if (project !== selected.project && project !== 'lib') continue;
    const part = await ide('read_file', {file, revision, path});
    if (part.error || part.unsaved || part.revision !== revision || typeof part.source !== 'string')
      throw Error(part.error || 'Could not verify ' + path);
    if (saved && saved.files.get(path) !== part.source) throw Error('File changed during reload: ' + path);
    files.set(path, part.source);
  }
  if (saved && files.size !== saved.files.size) throw Error('Files disappeared during reload.');
  const read = await ide('read_source');
  if (read.file !== file || read.revision !== revision || read.source !== files.get(selected.path))
    throw Error('Draft changed while reading the project.');
  return {read, files};
}
