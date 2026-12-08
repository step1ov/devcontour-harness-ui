// View revision 12 (harness 0.1.0-alpha.85) for the tests: the revision 11
// demo view with the last loop of the agent flow (`agent`). The loop values
// follow the harness projection (`agentLoopView`, the real alpha.88 envelopes
// in tests/contract/harness/agent-*.view.json): by default the agent session
// fixes the three blocking findings of round 1 of 3 while the driver runs.
import { revision11View } from './revision11.ts';

type Json = Record<string, any>;

/** The harness sentences of each loop state, as `agentLoopView` writes them. */
export const AGENT_LINES = {
  writing: 'Пишет агент (исправления раунда 1, блокирующих находок 3).',
  stopped:
    'Ход агента не закончен: драйвер не идёт — перезапустите harness agent drive (раунд 1, блокирующих находок 3).',
  review: 'Идёт ревью выпуска: раунд 2 из 3.',
  question:
    'Ждёт владельца: вопрос агента AQ-0123456789ab — ответ: harness agent drive … --answer "<текст>" (или правка файла ответов).',
  cap: 'Ждёт владельца: предел раундов ревью выпуска исчерпан: раунд 3 из 3 (release.maxRounds) оставил 2 блокирующих находок — решите: ещё один раунд исправлений — тот же harness agent drive с флагом --continue-round; больше раундов — поднять release.maxRounds; или принять ограничения, или изменить постановку',
  done: 'Выпуск готов: раунд 2 одобрен, refs/heads/harness/accepted продвинута до 222222222222.',
  targetMoved:
    'Ждёт владельца: раунд 2 одобрен, но refs/heads/harness/accepted (333333333333) ушла вбок от ветки harness/agent-a1b2c3d4e5f6: fast-forward невозможен — сведите цель с веткой (или ветку с целью) и повторите harness agent drive',
  notConverging:
    'Ждёт владельца: раунд ревью выпуска 2 принёс больше новых блокирующих находок (4), чем закрыл (1): исправления не сходятся — решите: продолжить — тот же harness agent drive с флагом --continue-round; или принять ограничения, или изменить постановку',
} as const;

/** The revision 11 demo view with an agent-flow loop, as revision 12. */
export function revision12View(lang: 'ru' | 'en' = 'ru', agent?: Json): Json {
  const v = revision11View(lang);
  v.viewRevision = 12;
  v.agent = agent ?? {
    id: 'a1b2c3d4e5f6',
    state: 'agent',
    running: true,
    round: 1,
    maxRounds: 3,
    blocking: 3,
    branch: 'harness/agent-a1b2c3d4e5f6',
    updatedAt: v.generatedAt,
    line: AGENT_LINES.writing,
  };
  return v;
}

/** The loop of each state the panel distinguishes. */
export function agentLoops(updatedAt: string): Record<string, Json> {
  const base = {
    id: 'a1b2c3d4e5f6',
    maxRounds: 3,
    branch: 'harness/agent-a1b2c3d4e5f6',
    updatedAt,
  };
  return {
    first: {
      ...base,
      state: 'agent',
      running: true,
      round: 0,
      line: 'Пишет агент.',
    },
    writing: {
      ...base,
      state: 'agent',
      running: true,
      round: 1,
      blocking: 3,
      line: AGENT_LINES.writing,
    },
    stopped: {
      ...base,
      state: 'agent',
      running: false,
      round: 1,
      blocking: 3,
      line: AGENT_LINES.stopped,
    },
    review: {
      ...base,
      state: 'review',
      running: true,
      round: 1,
      blocking: 3,
      line: AGENT_LINES.review,
    },
    question: {
      ...base,
      state: 'owner',
      running: false,
      round: 0,
      question: { id: 'AQ-0123456789ab', text: 'Grid or carousel for the tea photos?' },
      line: AGENT_LINES.question,
    },
    cap: { ...base, state: 'owner', running: false, round: 3, blocking: 2, line: AGENT_LINES.cap },
    done: { ...base, state: 'done', running: false, round: 2, blocking: 0, line: AGENT_LINES.done },
    // The approved round could not move the target: a plain rerun after aligning it, no flag.
    targetMoved: {
      ...base,
      state: 'owner',
      running: false,
      round: 2,
      blocking: 0,
      line: AGENT_LINES.targetMoved,
    },
    notConverging: {
      ...base,
      state: 'owner',
      running: false,
      round: 2,
      blocking: 4,
      line: AGENT_LINES.notConverging,
    },
    // The driver died during a release review: the round is not finished.
    reviewStopped: {
      ...base,
      state: 'review',
      running: false,
      round: 1,
      blocking: 3,
      line: AGENT_LINES.review,
    },
  };
}
