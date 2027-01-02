// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import type { IpcMain } from 'electron';
import { createTrustedIpcRegistrar } from '../trustedIpc';
import type { IpcHandler } from '../trustedIpc';

function setup() {
  const handlers = new Map<string, IpcHandler>();
  const listeners = new Map<string, IpcHandler>();
  const ipcMain = {
    handle: vi.fn((channel: string, handler: IpcHandler) => {
      handlers.set(channel, handler);
    }),
    on: vi.fn((channel: string, listener: IpcHandler) => {
      listeners.set(channel, listener);
    }),
  } as unknown as Pick<IpcMain, 'handle' | 'on'>;
  const logger = { error: vi.fn() };
  const registrar = createTrustedIpcRegistrar({
    ipcMain,
    isTrustedSender: (event) => Boolean((event as { trusted?: boolean } | null)?.trusted),
    logger,
  });
  return { handlers, listeners, logger, registrar };
}

const trustedEvent = { trusted: true };
const untrustedEvent = { trusted: false };

describe('createTrustedIpcRegistrar', () => {
  it('forwards trusted invoke handlers and blocks untrusted senders', async () => {
    const { handlers, logger, registrar } = setup();
    const listener = vi.fn((_event, value: number) => value * 2);
    registrar.handle('channel', listener);

    const wrapped = handlers.get('channel')!;
    expect(wrapped(trustedEvent, 21)).toBe(42);
    expect(listener).toHaveBeenCalledWith(trustedEvent, 21);

    listener.mockClear();
    await expect(wrapped(untrustedEvent, 21)).rejects.toThrow(
      'Blocked IPC "channel" from untrusted sender'
    );
    expect(listener).not.toHaveBeenCalled();
    expect(logger.error).toHaveBeenCalledWith('Blocked IPC "channel" from untrusted sender');
  });

  it('forwards trusted event listeners and ignores untrusted ones', () => {
    const { listeners, logger, registrar } = setup();
    const listener = vi.fn();
    registrar.on('event', listener);

    const wrapped = listeners.get('event')!;
    wrapped(trustedEvent, 'payload');
    expect(listener).toHaveBeenCalledWith(trustedEvent, 'payload');

    listener.mockClear();
    wrapped(untrustedEvent, 'payload');
    expect(listener).not.toHaveBeenCalled();
    expect(logger.error).toHaveBeenCalledWith('Blocked IPC "event" from untrusted sender');
  });
});
