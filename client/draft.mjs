// Group ordinary IDE calls into one terminal round trip. Only edit the draft
// this client created. Every write still carries the IDE's revision guard.
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

const target = ({file, revision}) => ({file, revision});

// These are ordinary x2c statements. Keep the resulting program readable
// and editable in the IDE, with state outside the frame loop.
function program(name, state, body) {
  if (typeof name !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_]{0,31}$/.test(name) ||
      typeof state !== 'string' || typeof body !== 'string' || !body.trim())
    throw Error('Expected app name, state declarations and x2c statements for the frame.');
  const indent = (s,n) => s.trim().split(/\r?\n/).map(line => line && ' '.repeat(n) + line).join('\n');
  return `import "x2cui" with App, Ui;

int main(void) {
  App app = auto App.open(title: "${name}", width: 360, height: 250);
${indent(state,2)}

  while (app.frame()) {
    Ui ui = app.ui();
    ui.column (width: fill, pad: 14, gap: 10) {
      ui.text("${name}", size: 20, font: CUI_FONT_MEDIUM);
${indent(body,6)}
    }
  }
  return 0;
}
`;
}

function summary({nodes}) {
  return {
    text:nodes.filter(n => n.label && !n.disabled && !n.actions.length).map(n => n.label),
    controls:nodes.filter(n => n.disabled || n.actions.length).map(n => ({
      label:n.label || n.id, value:n.value, disabled:n.disabled || undefined
    }))
  };
}

export function drafts(ide) {
  let draft, directory;
  async function app(name, state, body) {
    const source = program(name, state, body);
    const made = await create(name);
    if (made.error) return made;
    return {...await build(source), source};
  }

  async function create(name, topics = []) {
    if (draft) throw Error('This session already created ' + draft.file);
    if (!Array.isArray(topics) || topics.length > 8 || topics.some(t => typeof t !== 'string' || !t.trim()))
      throw Error('Expected an array of up to eight nonempty topic or symbol names.');
    const status = await ide('workspace_status');
    const made = await ide('create_app', {...target(status), name});
    if (made.error) return made;
    const read = await ide('read_source');
    if (!made.file?.startsWith('local/') || !made.revision || made.file !== read.file ||
        made.revision !== read.revision || !read.source) throw Error('Draft changed. Read source again.');
    draft = read;
    await ide('report_activity', {text:'Building ' + name, state:'working'});
    const result = {
      ...draft,
      language:(await ide('language_guide')).guide,
      ui:(await ide('ui_guide')).guide,
      next:'Use this draft and the guides above. Send ["build",source,steps] with the requested behavior. ' +
        'Look up only missing APIs or a specific diagnostic.'
    };
    // Optional help must not hide an already-created draft.
    if (topics.length) {
      try { result.help = await ide('lookup', {query:topics}); }
      catch (error) { result.help = {error:error.message}; }
    }
    return result;
  }

  async function build(source, steps = []) {
    if (!draft) throw Error('Use new first. For existing drafts use read_source and apply_edit.');
    if (typeof source !== 'string' || !source.trim() || !Array.isArray(steps))
      throw Error('Expected x2c source text and optional steps.');
    if (source !== draft.source) {
      const edit = await ide('apply_edit', {...target(draft), find:draft.source, replacement:source});
      if (!edit.applied || edit.unsaved) return edit;
      draft = {...target(edit), source};
    }
    const ref = target(draft);
    const start = performance.now();
    let run = await ide('build_and_run', {...ref, wait:true, timeoutMs:5000});
    const {attempt, buildStartedAt} = run;
    const deadline = Date.now() + 30000;
    while (run.building && run.attempt === attempt && Date.now() < deadline) {
      await delay(250);
      run = await ide('workspace_status');
    }
    if (run.error || run.building) return run;
    if (run.file !== ref.file || run.revision !== ref.revision || run.attempt !== attempt)
      throw Error('Draft or build changed. Check workspace_status.');
    const buildMs = Math.round(performance.now() - start);
    if (!run.running || !run.outputCurrent) return {...run, buildStartedAt, buildMs, diagnostics:await ide('diagnostics')};
    const result = await test(steps);
    return {...ref, running:true, outputCurrent:true, buildStartedAt, buildMs, ...result};
  }

  async function test(steps = []) {
    if (!draft || !Array.isArray(steps)) throw Error('Expected a new draft and an array of steps.');
    const start = performance.now();
    const finish = result => ({...result, checkMs:Math.round(performance.now() - start)});
    const ref = target(draft);
    const inspect = () => ide('inspect_ui', ref);
    let ui = await inspect();
    for (let i = 0; i < 20 && (!ui.nodes?.length) && !ui.error?.includes('Stale'); i++) {
      await delay(75);
      ui = await inspect();
    }
    if (!ui.nodes?.length) return finish({error:ui.error || 'No UI snapshot yet'});
    const result = {initial:summary(ui), steps:[]};
    for (const step of steps) {
      const set = Array.isArray(step);
      const [label, value] = set ? step : [step];
      const action = set ? 'set_value' : 'press';
      const matches = ui.nodes.filter(n => (n.label === label || n.id === label) && n.actions.includes(action));
      if (matches.length !== 1 || matches[0].disabled) {
        return finish({...result, stoppedAt:step, error:'Expected one enabled ' + action + ' control'});
      }
      const reply = await ide('interact', {...ref, id:matches[0].id, action, value});
      // Inspect even an unconfirmed action. Never repeat a possible write.
      ui = await inspect();
      if (!ui.nodes) return finish({...result, stoppedAt:step, error:ui.error, reply});
      result.steps.push({step, ...summary(ui)});
      if ((!reply.delivered && !reply.unchanged) || reply.retained === false || reply.error)
        return finish({...result, stoppedAt:step, error:reply.error || 'Check the observed value', reply,
          next:'Keep this tab visible without reopening the URL. Check ["test",[]] for late changes before continuing.'});
    }
    const shot = await ide('app_screenshot', ref);
    if (shot.png) {
      directory ??= mkdtempSync(join(tmpdir(), 'x2c-preview-'));
      result.preview = join(directory, 'preview.png');
      writeFileSync(result.preview, Buffer.from(shot.png, 'base64'));
    } else result.previewError = shot.error;
    return finish(result);
  }
  function resume(read) {
    if (draft) draft = draft.file === read.file && draft.source === read.source ? read : undefined;
  }
  return {app, create, build, test, resume, close() {
    if (directory) rmSync(directory, {recursive:true, force:true});
  }};
}
