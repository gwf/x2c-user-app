// Group ordinary IDE calls into one terminal round trip. Only edit the draft
// this client created. Every write still carries the IDE's revision guard.
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

const target = ({file, revision}) => ({file, revision});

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
  async function create(name) {
    if (draft) throw Error('This session already created ' + draft.file);
    const status = await ide('workspace_status');
    const made = await ide('create_app', {...target(status), name});
    if (made.error) return made;
    const read = await ide('read_source');
    if (!made.file?.startsWith('local/') || !made.revision || made.file !== read.file ||
        made.revision !== read.revision || !read.source) throw Error('Draft changed. Read source again.');
    draft = read;
    await ide('report_activity', {text:'Building ' + name, state:'working'});
    return {
      ...draft,
      language:(await ide('language_guide')).guide,
      ui:(await ide('ui_guide')).guide,
      next:'For a standard control app, send ["build",source,steps] now. Use the frame above and ' +
        'the controls in AGENTS.md. Fit the result and controls in 360 × 250 points. ' +
        'Use String.format("%.2f", value) for fixed decimals. Skip optional artwork and API searches.'
    };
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
    const attempt = run.attempt;
    const deadline = Date.now() + 30000;
    while (run.building && run.attempt === attempt && Date.now() < deadline) {
      await delay(250);
      run = await ide('workspace_status');
    }
    if (run.error || run.building) return run;
    if (run.file !== ref.file || run.revision !== ref.revision || run.attempt !== attempt)
      throw Error('Draft or build changed. Check workspace_status.');
    const buildMs = Math.round(performance.now() - start);
    if (!run.running || !run.outputCurrent) return {...run, buildMs, diagnostics:await ide('diagnostics')};
    const result = await test(steps);
    return {...ref, running:true, outputCurrent:true, buildMs, ...result};
  }

  async function test(steps = []) {
    if (!draft || !Array.isArray(steps)) throw Error('Expected a new draft and an array of steps.');
    const start = performance.now();
    const ref = target(draft);
    const inspect = () => ide('inspect_ui', ref);
    let ui = await inspect();
    for (let i = 0; i < 20 && (!ui.nodes?.length) && !ui.error?.includes('Stale'); i++) {
      await delay(75);
      ui = await inspect();
    }
    if (!ui.nodes?.length) return {error:ui.error || 'No UI snapshot yet'};
    const result = {initial:summary(ui), steps:[]};
    for (const step of steps) {
      const set = Array.isArray(step);
      const [label, value] = set ? step : [step];
      const action = set ? 'set_value' : 'press';
      const matches = ui.nodes.filter(n => (n.label === label || n.id === label) && n.actions.includes(action));
      if (matches.length !== 1 || matches[0].disabled) {
        return {...result, stoppedAt:step, error:'Expected one enabled ' + action + ' control'};
      }
      const reply = await ide('interact', {...ref, id:matches[0].id, action, value});
      // Inspect even an unconfirmed action. Never repeat a possible write.
      ui = await inspect();
      if (!ui.nodes) return {...result, stoppedAt:step, error:ui.error, reply};
      result.steps.push({step, ...summary(ui)});
      if ((!reply.delivered && !reply.unchanged) || reply.retained === false || reply.error)
        return {...result, stoppedAt:step, error:reply.error || 'Check the observed value', reply};
    }
    const shot = await ide('app_screenshot', ref);
    if (shot.png) {
      directory ??= mkdtempSync(join(tmpdir(), 'x2c-preview-'));
      result.preview = join(directory, 'preview.png');
      writeFileSync(result.preview, Buffer.from(shot.png, 'base64'));
    } else result.previewError = shot.error;
    return {...result, checkMs:Math.round(performance.now() - start)};
  }
  return {create, build, test, close() {
    if (directory) rmSync(directory, {recursive:true, force:true});
  }};
}
