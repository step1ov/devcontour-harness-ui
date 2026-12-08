// «Поток agent» (`agent`, view revision 12, harness 0.1.0-alpha.85): the last
// loop of `harness agent drive` — one agent session writes the release from
// one brief, the harness runs the full gates, the clean-environment pass and
// an independent release review each round, sends the blocking findings back
// to the same session, stops for the owner and records the release as done
// by itself. The panel shows the state, the round of the limit, the blocking
// findings of the last round, the harness's own sentence and what the owner
// does (the command to answer, decide or restart). It is read-only: a person
// runs the commands. The view carries no list of findings, gate outcomes,
// timings or spend per turn; the panel says where they are instead of
// deriving them (docs/harness-proposals.md, P17).

import { dict, knownLabel, type Lang } from '../model/dict.ts';
import {
  agentDriverStopped,
  agentLoopOf,
  agentRoundShown,
  knownAgentState,
} from '../model/revision12.ts';
import type { AgentLoopView, OperatorView } from '../model/view.ts';
import { Badge, type Tone } from './ui/badge.tsx';
import { Block, clockOf } from './common.tsx';

const tones: Record<string, Tone> = { agent: 'info', review: 'info', owner: 'warn', done: 'ok' };

/**
 * The `harness agent drive` command of this loop, with placeholders for what
 * the view does not name. The release review contract is built from the brief
 * and the owner answers, so a rerun names the answers file too: optional
 * (`[--owner-answers …]`) unless the owner answers through that file.
 */
function driveCommand(
  t: ReturnType<typeof dict>,
  extra = '',
  answers: 'optional' | 'given' = 'optional',
): string {
  const k = t.r14;
  const file = answers === 'given' ? `--owner-answers ${k.answersFile}` : k.answersOptional;
  return (
    `npx harness agent drive --state ${t.r6.stateDir} --policy ${k.policyFile} ` +
    `--brief ${k.briefFile} ${file}${extra}`
  );
}

/** The round line: none yet, the round under review, the fixes after a round, or the last round. */
export function agentRoundText(a: AgentLoopView, lang: Lang = 'ru'): string {
  const k = dict(lang).r14;
  // A stopped driver runs no review: the round is not finished, not running.
  if (a.state === 'review')
    return a.running
      ? k.roundRuns(agentRoundShown(a), a.maxRounds)
      : k.roundUnfinished(agentRoundShown(a), a.maxRounds);
  if (a.round === 0) return k.roundNone(a.maxRounds);
  if (a.state === 'agent') return k.roundFixing(a.round, a.maxRounds);
  return k.roundOf(a.round, a.maxRounds);
}

export function AgentLoopPanel({
  view,
  lang = 'ru',
  timeZone,
  now,
}: {
  view: Pick<OperatorView, 'agent'>;
  lang?: Lang;
  timeZone?: string | undefined;
  now?: number | undefined;
}) {
  const a = agentLoopOf(view);
  // Revision 11 and earlier, or a state without a loop: no panel.
  if (!a) return null;
  const t = dict(lang);
  const k = t.r14;
  const known = knownAgentState(a);
  const stateName = knownLabel(k.agentState, a.state);
  const stopped = agentDriverStopped(a);
  const owner = a.state === 'owner';
  return (
    <Block
      t={t}
      title={k.agentTitle}
      testid="agent-loop"
      aside={k.agentUpdated(clockOf(a.updatedAt, t, timeZone, now))}
    >
      <p className="hui-muted">{k.agentIntro}</p>
      <div
        className="hui:flex hui:flex-wrap hui:items-center hui:gap-2"
        data-testid="agent-state"
        data-state={a.state}
      >
        <Badge tone={known ? (tones[known] ?? 'outline') : 'outline'}>
          {stateName ?? <code>{a.state}</code>}
        </Badge>
        {a.state === 'agent' || a.state === 'review' ? (
          <Badge
            tone={a.running ? 'ok' : 'warn'}
            data-testid="agent-driver"
            {...(stopped ? { 'data-status': 'blocked' } : {})}
          >
            {a.running ? k.driverRuns : k.driverStopped}
          </Badge>
        ) : null}
        <span className="hui:text-sm" data-testid="agent-round">
          {agentRoundText(a, lang)}
        </span>
        <span className="hui-muted hui:text-sm" data-testid="agent-branch">
          {k.branch(a.branch)}
        </span>
      </div>
      <p className="hui:text-sm" data-testid="agent-blocking">
        {k.blockingTitle}:{' '}
        {a.blocking === undefined ? (
          k.blockingNotYet
        ) : a.blocking === 0 ? (
          k.blockingNone
        ) : (
          <strong data-status="blocked">{a.blocking}</strong>
        )}
      </p>
      <p className="hui-muted hui:text-xs" data-testid="agent-where">
        {k.blockingWhere}
      </p>
      <div data-testid="agent-line">
        <span className="hui-muted hui:text-xs">{k.harnessLine}</span>
        {owner || stopped ? (
          <p className="hui:m-0 hui:text-sm hui-agent-flag" data-status="blocked">
            <strong className="hui-agent-flag-label" data-testid="agent-line-flag">
              {owner ? k.lineOwner : k.lineStopped}
            </strong>{' '}
            {a.line}
          </p>
        ) : (
          <p className="hui:m-0 hui:text-sm">{a.line}</p>
        )}
      </div>
      {owner ? (
        <div className="hui-item" data-testid="agent-owner">
          <strong>{k.ownerTitle}</strong>
          {a.question ? (
            <>
              <p className="hui:m-0" data-testid="agent-question">
                {/* With --no-titles the harness sends the ID as the text: not twice. */}
                <span className="hui-muted">
                  {k.questionTitle(a.question.id)}
                  {a.question.text !== a.question.id ? ': ' : ''}
                </span>
                {a.question.text !== a.question.id ? a.question.text : null}
              </p>
              <p className="hui:m-0 hui:text-sm">
                {k.answerFlag}{' '}
                <code data-testid="agent-answer-command">
                  {driveCommand(t, ` --answer "${k.answerText}"`)}
                </code>
              </p>
              <p className="hui-muted hui:m-0 hui:text-sm">
                {k.answerFile}{' '}
                <code data-testid="agent-answers-command">{driveCommand(t, '', 'given')}</code>
                {' — '}
                {k.answerFileWhy}
              </p>
            </>
          ) : (
            <p className="hui:m-0 hui:text-sm">
              {k.stopWhy}{' '}
              <code data-testid="agent-decide-command">
                {driveCommand(t, ` ${k.flagFromLine}`)}
              </code>
            </p>
          )}
        </div>
      ) : stopped ? (
        <p className="hui:text-sm" data-testid="agent-restart">
          {k.restartWhy} <code data-testid="agent-restart-command">{driveCommand(t)}</code>
        </p>
      ) : a.state === 'done' ? (
        <p className="hui-muted hui:text-sm" data-testid="agent-done">
          {k.doneWhy}
        </p>
      ) : null}
    </Block>
  );
}
