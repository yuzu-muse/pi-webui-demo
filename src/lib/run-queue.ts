export type QueueMode = "steer" | "followUp";
export type RunQueueState = { steering: string[]; followUp: string[] };

export function emptyRunQueue(): RunQueueState {
  return { steering: [], followUp: [] };
}

export function enqueueRunMessage(
  state: RunQueueState,
  mode: QueueMode,
  message: string,
): RunQueueState {
  return mode === "steer"
    ? { ...state, steering: [...state.steering, message] }
    : { ...state, followUp: [...state.followUp, message] };
}

export function rollbackRunMessage(
  state: RunQueueState,
  mode: QueueMode,
  message: string,
): RunQueueState {
  const key = mode === "steer" ? "steering" : "followUp";
  const items = state[key];
  const index = items.lastIndexOf(message);
  if (index < 0) return state;
  const nextItems = [...items];
  nextItems.splice(index, 1);
  return { ...state, [key]: nextItems };
}

export function clearRunQueue(state: RunQueueState): RunQueueState {
  return state.steering.length === 0 && state.followUp.length === 0
    ? state
    : emptyRunQueue();
}
