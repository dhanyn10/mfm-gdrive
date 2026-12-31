interface ErrorLike {
  message?: unknown;
  code?: unknown;
}

// Helper to detect network errors
export function isNetworkError(error: unknown): boolean {
  if (!error) return false;
  const { message = '', code = '' } = error as ErrorLike;
  const msg = typeof message === 'string' ? message : '';
  const errCode = typeof code === 'string' ? code : '';
  return (
    msg.includes('ETIMEDOUT') || errCode === 'ETIMEDOUT' ||
    msg.includes('ENOTFOUND') || errCode === 'ENOTFOUND' ||
    msg.includes('ECONNREFUSED') || errCode === 'ECONNREFUSED' ||
    msg.includes('ECONNRESET') || errCode === 'ECONNRESET'
  );
}

export function throwNetworkError(contextMsg: string): never {
  const err = new Error(`${contextMsg} Please check your internet connection.`) as Error & {
    code?: string;
  };
  err.code = 'NETWORK_ERROR';
  throw err;
}
