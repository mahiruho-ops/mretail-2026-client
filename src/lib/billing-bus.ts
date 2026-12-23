type Listener = (message: string) => void;

const listeners = new Set<Listener>();

export function emitSubscriptionRequired(message: string) {
  for (const listener of listeners) listener(message);
}

export function subscribeSubscriptionRequired(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
