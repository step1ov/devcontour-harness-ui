// ui 0.1.0-alpha.14 (harness 0.1.0-alpha.85–.88, view revision 12): the
// last loop of the agent flow on the home screen — its state, whether the
// driver runs, the round of the limit, the blocking findings of the last
// round, the harness line and what the owner does (the answer, the decision
// or the restart command; the panel stays read-only). Views of revision 11
// and earlier render as in alpha.13; Health names revision 12.
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  AGENT_LOOP_STATES,
  AgentLoopPanel,
  Health,
  Overview,
  agentDriverStopped,
  agentLoopOf,
  agentRoundShown,
  agentRoundText,
  agentWaitsForOwner,
  checkOverview,
  checkView,
  dictionaries,
  knownAgentState,
  type AgentLoopView,
  type OperatorView,
} from '../src/index.ts';
import { revision10View } from './revision10.ts';
import { revision11View } from './revision11.ts';
import { AGENT_LINES, agentLoops, revision12View } from './revision12.ts';

type Json = Record<string, any>;
const read = (rel: string): Json =>
  JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8')) as Json;
const viewOf = (doc: Json): OperatorView => {
  const c = checkView(doc);
  if (!c.ok) throw new Error(c.message);
  return c.view;
};
const html = (el: ReactElement) => renderToStaticMarkup(el);
const shown = (markup: string) =>
  markup
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
/** The text of the first element with this test id (and its children). */
function part(markup: string, testid: string): string {
  const start = markup.indexOf(`data-testid="${testid}"`);
  assert.ok(start >= 0, testid);
  const open = markup.lastIndexOf('<', start);
  const tag = /^<([a-z0-9]+)/.exec(markup.slice(open))![1]!;
  let depth = 0;
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'g');
  re.lastIndex = open;
  for (let m = re.exec(markup); m; m = re.exec(markup)) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return shown(markup.slice(open, m.index + m[0].length));
  }
  throw new Error('unclosed ' + testid);
}
/** The markup without the agent panel (the first element with its test id). */
function withoutAgent(markup: string): string {
  const start = markup.indexOf('data-testid="agent-loop"');
  assert.ok(start >= 0);
  const open = markup.lastIndexOf('<', start);
  const tag = /^<([a-z0-9]+)/.exec(markup.slice(open))![1]!;
  let depth = 0;
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'g');
  re.lastIndex = open;
  for (let m = re.exec(markup); m; m = re.exec(markup)) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return markup.slice(0, open) + markup.slice(m.index + m[0].length);
  }
  throw new Error('unclosed agent-loop');
}
const TZ = 'UTC';
const loops = (lang: 'ru' | 'en' = 'ru') => agentLoops(revision12View(lang).generatedAt);
const withLoop = (name: string, lang: 'ru' | 'en' = 'ru') =>
  viewOf(revision12View(lang, loops(lang)[name]));
const panel = (name: string, lang: 'ru' | 'en' = 'ru') =>
  html(<AgentLoopPanel view={withLoop(name, lang)} lang={lang} timeZone={TZ} />);

test('both dictionaries carry the alpha.14 texts with the same keys', () => {
  assert.deepEqual(
    Object.keys(dictionaries.ru.r14).sort(),
    Object.keys(dictionaries.en.r14).sort(),
  );
  for (const lang of ['ru', 'en'] as const)
    assert.deepEqual(
      Object.keys(dictionaries[lang].r14.agentState).sort(),
      [...AGENT_LOOP_STATES].sort(),
      lang,
    );
});

test('accessors: the loop, its known state, a stopped driver and the round shown', () => {
  assert.equal(agentLoopOf(viewOf(revision11View())), undefined);
  assert.equal(agentLoopOf(viewOf(revision10View())), undefined);
  const l = loops();
  const of = (name: string) => l[name] as AgentLoopView;
  assert.equal(agentLoopOf(withLoop('writing'))?.state, 'agent');
  assert.equal(knownAgentState(of('review')), 'review');
  assert.equal(knownAgentState({ state: 'later' as AgentLoopView['state'] }), undefined);
  assert.equal(agentDriverStopped(of('writing')), false);
  assert.equal(agentDriverStopped(of('stopped')), true);
  assert.equal(agentDriverStopped({ state: 'review', running: false }), true);
  // Waiting for the owner or done is not a stopped driver.
  assert.equal(agentDriverStopped(of('question')), false);
  assert.equal(agentDriverStopped(of('done')), false);
  assert.equal(agentWaitsForOwner(of('cap')), true);
  assert.equal(agentWaitsForOwner(of('writing')), false);
  // The review runs the round after the last finished one.
  assert.equal(agentRoundShown(of('review')), 2);
  assert.equal(agentRoundShown(of('cap')), 3);
});

test('the round line: none yet, fixes after a round, a round under review, the last round', () => {
  const l = loops();
  const of = (name: string, lang: 'ru' | 'en' = 'ru') => agentRoundText(l[name] as any, lang);
  assert.equal(of('first'), 'Раундов ревью ещё не было · предел 3');
  assert.equal(of('writing'), 'Исправления после раунда 1 из 3');
  assert.equal(of('review'), 'Идёт раунд 2 из 3');
  assert.equal(of('cap'), 'Раунд 3 из 3');
  assert.equal(of('done'), 'Раунд 2 из 3');
  assert.equal(of('writing', 'en'), 'Fixes after round 1 of 3');
  assert.equal(of('review', 'en'), 'Round 2 of 3 runs');
  assert.equal(of('reviewStopped'), 'Раунд 2 из 3 не закончен');
  assert.equal(of('reviewStopped', 'en'), 'Round 2 of 3 not finished');
});

test('the agent writes the fixes of a round: state, running driver, round, blocking findings, harness line', () => {
  const m = panel('writing');
  assert.match(m, /data-testid="agent-state" data-state="agent"/);
  assert.equal(part(m, 'agent-driver'), 'драйвер идёт');
  assert.equal(part(m, 'agent-round'), 'Исправления после раунда 1 из 3');
  assert.equal(part(m, 'agent-branch'), 'ветка harness/agent-a1b2c3d4e5f6');
  assert.equal(part(m, 'agent-blocking'), 'Блокирующие находки последнего раунда: 3');
  assert.match(m, /<strong data-status="blocked">3<\/strong>/);
  assert.equal(part(m, 'agent-line'), 'Строка harness ' + AGENT_LINES.writing);
  // Where the findings list, the gates, timings and spend are: named, not derived.
  assert.match(part(m, 'agent-where'), /записи ревью выпуска/);
  assert.match(part(m, 'agent-where'), /harness agent drive/);
  // Nothing for the owner while the agent writes.
  for (const id of ['agent-owner', 'agent-restart', 'agent-done'])
    assert.equal(m.includes(`data-testid="${id}"`), false, id);
  assert.equal(m.includes('data-status="blocked">Пишет'), false);
  assert.match(part(m, 'agent-loop'), /^Поток agent обновлено \d\d:\d\d/);
});

test('the first turn: no rounds and no findings yet', () => {
  const m = panel('first');
  assert.equal(part(m, 'agent-round'), 'Раундов ревью ещё не было · предел 3');
  assert.equal(
    part(m, 'agent-blocking'),
    'Блокирующие находки последнего раунда: раундов ещё не было',
  );
});

test('a release review runs: the round in work, no owner action', () => {
  const m = panel('review');
  assert.match(m, /data-state="review"/);
  assert.equal(part(m, 'agent-driver'), 'драйвер идёт');
  assert.equal(part(m, 'agent-round'), 'Идёт раунд 2 из 3');
  assert.equal(m.includes('data-testid="agent-owner"'), false);
});

test('a stopped driver: flagged, with the restart command', () => {
  const m = panel('stopped');
  assert.match(m, /data-testid="agent-driver" data-status="blocked"/);
  assert.equal(part(m, 'agent-driver'), 'драйвер не идёт');
  assert.equal(
    part(m, 'agent-restart-command'),
    'npx harness agent drive --state <каталог состояния> --policy <политика> --brief <постановка.md> [--owner-answers <файл ответов>]',
  );
  assert.match(part(m, 'agent-line'), /перезапустите harness agent drive/);
  // The stopped driver marks the harness line with a visible prefix.
  assert.equal(part(m, 'agent-line-flag'), 'Драйвер не идёт:');
});

test('an agent question: the question, the answer command and the answers file', () => {
  const m = panel('question');
  assert.match(m, /data-state="owner"/);
  // Waiting for the owner is not a driver state.
  assert.equal(m.includes('data-testid="agent-driver"'), false);
  assert.equal(
    part(m, 'agent-question'),
    'Вопрос агента AQ-0123456789ab: Grid or carousel for the tea photos?',
  );
  assert.equal(
    part(m, 'agent-answer-command'),
    'npx harness agent drive --state <каталог состояния> --policy <политика> --brief <постановка.md> [--owner-answers <файл ответов>] --answer "<ответ>"',
  );
  // The answers-file route names the file explicitly.
  assert.equal(
    part(m, 'agent-answers-command'),
    'npx harness agent drive --state <каталог состояния> --policy <политика> --brief <постановка.md> --owner-answers <файл ответов>',
  );
  assert.equal(m.includes('data-testid="agent-decide-command"'), false);
  // With --no-titles the text is the ID: shown once.
  const bare = loops().question!;
  bare.question = { id: 'AQ-0123456789ab', text: 'AQ-0123456789ab' };
  const b = html(<AgentLoopPanel view={viewOf(revision12View('ru', bare))} lang="ru" />);
  assert.equal(part(b, 'agent-question'), 'Вопрос агента AQ-0123456789ab');
});

test('the round cap: blocking findings, the harness reason and the decision command', () => {
  const m = panel('cap');
  assert.equal(part(m, 'agent-round'), 'Раунд 3 из 3');
  assert.equal(part(m, 'agent-blocking'), 'Блокирующие находки последнего раунда: 2');
  assert.equal(part(m, 'agent-line'), 'Строка harness Нужно решение владельца: ' + AGENT_LINES.cap);
  assert.match(m, /data-testid="agent-line"><span[^>]*>[^<]*<\/span><p [^>]*data-status="blocked"/);
  assert.match(part(m, 'agent-owner'), /^Что сделать владельцу Агент остановлен/);
  assert.equal(
    part(m, 'agent-decide-command'),
    'npx harness agent drive --state <каталог состояния> --policy <политика> --brief <постановка.md> [--owner-answers <файл ответов>] [<флаг из строки, если есть>]',
  );
  assert.match(part(m, 'agent-owner'), /с флагом, если строка его называет/);
  assert.equal(m.includes('data-testid="agent-question"'), false);
});

test('a stop without a flag (target moved): the decision command keeps the flag optional', () => {
  for (const lang of ['ru', 'en'] as const) {
    const m = panel('targetMoved', lang);
    assert.match(m, /data-state="owner"/);
    assert.match(part(m, 'agent-line'), /повторите harness agent drive$/);
    // The line names no flag; the command must not demand one.
    assert.equal(AGENT_LINES.targetMoved.includes('--continue-round'), false);
    const cmd = part(m, 'agent-decide-command');
    assert.match(
      cmd,
      lang === 'ru' ? / \[<флаг из строки, если есть>\]$/ : / \[<flag from the line, if any>\]$/,
    );
    assert.equal(/ <(флаг|flag)[^>]*>$/.test(cmd.replace(/\[[^\]]*\]$/, '')), false, lang);
    assert.match(
      part(m, 'agent-owner'),
      lang === 'ru'
        ? /тот же запуск, с флагом, если строка его называет/
        : /with the flag if the line names one/,
    );
  }
  const en = panel('targetMoved', 'en');
  assert.equal(
    part(en, 'agent-decide-command'),
    'npx harness agent drive --state <state dir> --policy <policy> --brief <brief.md> [--owner-answers <answers file>] [<flag from the line, if any>]',
  );
  assert.equal(part(en, 'agent-line-flag'), 'The owner must act:');
});

test('not converging: the line names --continue-round, the decision command rendered by the panel', () => {
  const m = panel('notConverging');
  assert.equal(part(m, 'agent-round'), 'Раунд 2 из 3');
  assert.equal(part(m, 'agent-blocking'), 'Блокирующие находки последнего раунда: 4');
  assert.match(part(m, 'agent-line'), /исправления не сходятся/);
  assert.match(part(m, 'agent-line'), /--continue-round/);
  assert.equal(part(m, 'agent-line-flag'), 'Нужно решение владельца:');
  assert.equal(
    part(m, 'agent-decide-command'),
    'npx harness agent drive --state <каталог состояния> --policy <политика> --brief <постановка.md> [--owner-answers <файл ответов>] [<флаг из строки, если есть>]',
  );
});

test('a review whose driver stopped: the round is not finished, not running', () => {
  const m = panel('reviewStopped');
  assert.match(m, /data-state="review"/);
  assert.equal(part(m, 'agent-driver'), 'драйвер не идёт');
  assert.equal(part(m, 'agent-round'), 'Раунд 2 из 3 не закончен');
  assert.equal(m.includes('Идёт раунд'), false);
  assert.equal(part(m, 'agent-line-flag'), 'Драйвер не идёт:');
  assert.match(part(m, 'agent-restart-command'), /harness agent drive/);
  const en = panel('reviewStopped', 'en');
  assert.equal(part(en, 'agent-round'), 'Round 2 of 3 not finished');
  assert.equal(en.includes(' runs<'), false);
  assert.equal(part(en, 'agent-line-flag'), 'The driver is not running:');
});

test('the marked harness line carries a visible marker class; an unmarked line does not', () => {
  const marked =
    /<p class="[^"]*\bhui-agent-flag\b[^"]*" data-status="blocked"><strong class="hui-agent-flag-label" data-testid="agent-line-flag">/;
  for (const name of ['cap', 'question', 'stopped', 'targetMoved', 'reviewStopped'])
    assert.match(panel(name), marked, name);
  for (const name of ['writing', 'review', 'first', 'done']) {
    const m = panel(name);
    assert.equal(m.includes('hui-agent-flag'), false, name);
    assert.equal(m.includes('data-testid="agent-line-flag"'), false, name);
  }
  // The marker class is styled with the warn tokens (no new colours).
  const css = readFileSync(new URL('../src/components/styles.css', import.meta.url), 'utf8');
  const rule = /\.hui-agent-flag \{([^}]*)\}/.exec(css)?.[1] ?? '';
  assert.match(rule, /border-left: 3px solid var\(--hui-warn\)/);
  assert.match(rule, /background: var\(--hui-warn-bg\)/);
  assert.match(
    /\.hui-agent-flag-label \{([^}]*)\}/.exec(css)?.[1] ?? '',
    /color: var\(--hui-warn\)/,
  );
});

test('a done release: no findings, recorded by itself, no command', () => {
  const m = panel('done');
  assert.match(m, /data-state="done"/);
  assert.equal(part(m, 'agent-blocking'), 'Блокирующие находки последнего раунда: нет');
  assert.match(part(m, 'agent-done'), /^Итог выпуска записан сам/);
  assert.equal(/agent-(answer|decide|restart)-command/.test(m), false);
  assert.equal(m.includes('data-status="blocked"'), false);
});

test('an unknown state of a later harness is shown as its code, with no owner action', () => {
  const later = { ...loops().writing!, state: 'later-state' };
  const m = html(<AgentLoopPanel view={viewOf(revision12View('ru', later))} lang="ru" />);
  assert.match(part(m, 'agent-state'), /^later-state /);
  assert.match(m, /<code>later-state<\/code>/);
  assert.equal(/agent-(owner|restart|done|driver)"/.test(m), false);
});

test('English: the panel texts in English, the harness line as sent', () => {
  const m = panel('question', 'en');
  assert.match(part(m, 'agent-loop'), /^Agent flow updated /);
  assert.equal(
    part(m, 'agent-state'),
    'waits for the owner No review rounds yet · limit 3 branch harness/agent-a1b2c3d4e5f6',
  );
  assert.equal(
    part(m, 'agent-answer-command'),
    'npx harness agent drive --state <state dir> --policy <policy> --brief <brief.md> [--owner-answers <answers file>] --answer "<answer>"',
  );
  assert.equal(
    part(m, 'agent-answers-command'),
    'npx harness agent drive --state <state dir> --policy <policy> --brief <brief.md> --owner-answers <answers file>',
  );
  assert.equal(part(m, 'agent-line'), 'Harness line The owner must act: ' + AGENT_LINES.question);
  const w = panel('writing', 'en');
  assert.equal(part(w, 'agent-blocking'), 'Blocking findings of the last round: 3');
  assert.equal(part(w, 'agent-driver'), 'driver runs');
});

test('the home screen shows the loop above the lead and previews; nothing else changes', () => {
  const v = withLoop('cap');
  const o = html(<Overview view={v} lang="ru" timeZone={TZ} />);
  assert.ok(o.includes('data-testid="agent-loop"'));
  assert.ok(o.indexOf('data-testid="agent-loop"') > o.indexOf('data-testid="hero"'));
  assert.ok(o.indexOf('data-testid="agent-loop"') < o.indexOf('data-testid="previews"'));
  // The same view without the section renders the same home screen without the panel.
  const plain = revision12View('ru', loops().cap);
  delete plain.agent;
  const p = html(<Overview view={viewOf(plain)} lang="ru" timeZone={TZ} />);
  assert.equal(withoutAgent(o), p);
});

test('views of revision 11 and earlier render as in alpha.13: no agent panel', () => {
  for (const [name, doc] of [
    ['revision 11', revision11View()],
    ['revision 10', revision10View()],
    ['fixture', read('../fixtures/ru/view.sample.json')],
    ['alpha.73 empty', read('./contract/harness-0.1.0-alpha.73/empty-state.view.json').data],
    ['alpha.73 thin', read('./contract/harness-0.1.0-alpha.73/setup-progress-thin.view.json').data],
  ] as const) {
    const c = checkOverview(doc);
    assert.ok(c.ok && !('setup' in c), name);
    const view = (c as { view: OperatorView }).view;
    const o = html(<Overview view={view} lang="ru" timeZone={TZ} />);
    assert.equal(o.includes('agent-loop'), false, name);
    assert.equal(html(<AgentLoopPanel view={view} lang="ru" />), '', name);
    // A revision 11 view given a revision 12 number but no loop renders the same.
    const same = html(<Overview view={{ ...view, viewRevision: 12 }} lang="ru" timeZone={TZ} />);
    assert.equal(same, o, name);
  }
});

test('real alpha.88 envelopes with a loop render on the home screen', () => {
  const states: Record<string, string> = {
    question: 'owner',
    cap: 'owner',
    running: 'agent',
    done: 'done',
  };
  for (const [name, state] of Object.entries(states)) {
    const env = read(`./contract/harness/agent-${name}.view.json`);
    const c = checkOverview(env.data);
    assert.ok(c.ok && !('setup' in c), name);
    const o = html(<Overview view={(c as { view: OperatorView }).view} lang="en" timeZone={TZ} />);
    assert.match(o, new RegExp(`data-testid="agent-state" data-state="${state}"`), name);
    const flag = state === 'owner' ? 'The owner must act: ' : '';
    assert.equal(part(o, 'agent-line'), 'Harness line ' + flag + env.data.agent.line, name);
  }
  const q = html(
    <AgentLoopPanel
      view={viewOf(read('./contract/harness/agent-question.view.json').data)}
      lang="en"
    />,
  );
  assert.equal(
    part(q, 'agent-question'),
    'Agent question AQ-0123456789ab: Grid or carousel for the tea photos?',
  );
  const cap = html(
    <AgentLoopPanel view={viewOf(read('./contract/harness/agent-cap.view.json').data)} lang="en" />,
  );
  assert.equal(part(cap, 'agent-round'), 'Round 3 of 3');
  assert.equal(part(cap, 'agent-blocking'), 'Blocking findings of the last round: 2');
});

test('Health names view revision 12', () => {
  const v = viewOf(read('./contract/harness/agent-running.view.json').data);
  const m = html(<Health view={v} lang="en" timeZone={TZ} />);
  assert.match(part(m, 'health-versions'), /view: version 1, revision 12/);
  assert.match(part(m, 'health-versions'), /0\.1\.0-alpha\.88/);
  const r = html(<Health view={withLoop('writing')} lang="ru" timeZone={TZ} />);
  assert.match(part(r, 'health-versions'), /представление: версия 1, ревизия 12/);
});

test('the gate keeps revision 12 views and flags a newer one', () => {
  const c = checkView(revision12View());
  assert.equal(c.ok && c.newerRevision, false);
  const later = checkView({ ...revision12View(), viewRevision: 13 });
  assert.equal(later.ok && later.newerRevision, true);
});
