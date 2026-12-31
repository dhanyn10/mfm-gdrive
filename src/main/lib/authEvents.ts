import { IPC_CHANNELS } from '../../shared/contracts/ipc';

interface EventWithSender {
  sender?: {
    send?: (channel: string, ...args: unknown[]) => void;
  };
}

// Helper to redirect to auth view in the renderer
export function redirectToAuth(event: unknown): void {
  const eventLike = event as EventWithSender | null | undefined;
  eventLike?.sender?.send?.(IPC_CHANNELS.authRequired);
}
