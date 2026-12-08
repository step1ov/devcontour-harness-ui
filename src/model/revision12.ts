// View revision 12 (harness 0.1.0-alpha.85): the last loop of the agent flow
// (`agent`): one agent session writes the release from one brief, the harness
// runs the full gates and an independent release review each round, sends the
// blocking findings back to the same session, stops for the owner (a question
// of the agent, the round cap, rounds that do not converge, a moved target)
// and records the release as done by itself. The section carries the state,
// the round and its limit, the blocking findings of the last round, the
// branch, the open question and the harness's own sentence of the loop. The
// fields are typed in view.ts and checked by the gate; these accessors only
// say «absent» for an older harness or a state without a loop. Pure: no React.

import type { AgentLoopState, AgentLoopView, OperatorView } from './view.ts';

export type { AgentLoopState, AgentLoopView } from './view.ts';

/** The loop states this build names; any other is shown as its code. */
export const AGENT_LOOP_STATES: readonly AgentLoopState[] = ['agent', 'review', 'owner', 'done'];

/** The last loop of the agent flow; `undefined` without a loop or for an older harness. */
export function agentLoopOf(view: Pick<OperatorView, 'agent'>): AgentLoopView | undefined {
  return view.agent;
}

/** A state this build knows, or `undefined` (a later harness): the panel then shows the code. */
export function knownAgentState(a: Pick<AgentLoopView, 'state'>): AgentLoopState | undefined {
  return (AGENT_LOOP_STATES as readonly string[]).includes(a.state) ? a.state : undefined;
}

/**
 * Whether the owner must act: the loop waits in `owner`. An unknown state
 * of a later harness is not read as a wait.
 */
export const agentWaitsForOwner = (a: Pick<AgentLoopView, 'state'>): boolean => a.state === 'owner';

/**
 * Whether the driver has stopped in a state where it should run (`agent`
 * or `review` without a running driver): the harness line names the restart.
 */
export const agentDriverStopped = (a: Pick<AgentLoopView, 'state' | 'running'>): boolean =>
  (a.state === 'agent' || a.state === 'review') && !a.running;

/** The round the loop is in: the review now runs round N+1; otherwise the last finished one. */
export const agentRoundShown = (a: Pick<AgentLoopView, 'state' | 'round'>): number =>
  a.state === 'review' ? a.round + 1 : a.round;
