/**
 * IPC payload validation for the main-process boundary.
 *
 * Renderer input is untrusted: validate shape/type before calling services.
 * Errors are `IpcValidationError` with code `INVALID_PAYLOAD` so IPC handlers
 * can return the same structured error shape the renderer already handles.
 */

export class IpcValidationError extends Error {
  readonly code = 'INVALID_PAYLOAD';

  constructor(message: string) {
    super(message);
    this.name = 'IpcValidationError';
  }
}

type RenameOperation = 'replace' | 'slice' | 'pad';

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0;

const isOptionalString = (value: unknown): boolean =>
  value === undefined || value === null || typeof value === 'string';

const isOptionalFiniteNumber = (value: unknown): boolean =>
  value === undefined ||
  value === null ||
  (typeof value === 'number' && Number.isFinite(value));

const isRenameOperation = (value: unknown): value is RenameOperation =>
  value === 'replace' || value === 'slice' || value === 'pad';

const isValidPadPosition = (value: unknown): boolean =>
  value === undefined || value === null || value === 'start' || value === 'end';

export function assertDriveListRequest({
  parentId,
  pageToken,
  customTimeout,
}: {
  parentId: unknown;
  pageToken?: unknown;
  customTimeout?: unknown;
}): void {
  if (!isNonEmptyString(parentId)) {
    throw new IpcValidationError('parentId must be a non-empty string');
  }
  if (!isOptionalString(pageToken)) {
    throw new IpcValidationError('pageToken must be a string or null');
  }
  if (!isOptionalFiniteNumber(customTimeout)) {
    throw new IpcValidationError('customTimeout must be a finite number or null');
  }
}

function assertReplaceParams(params: Record<string, unknown>): void {
  if (typeof params.search !== 'string') {
    throw new IpcValidationError('replace.search must be a string');
  }
  if (!isOptionalString(params.replace)) {
    throw new IpcValidationError('replace.replace must be a string or null');
  }
}

function assertSliceParams(params: Record<string, unknown>): void {
  if (!isOptionalFiniteNumber(params.start)) {
    throw new IpcValidationError('slice.start must be a finite number');
  }
  if (!isOptionalFiniteNumber(params.end)) {
    throw new IpcValidationError('slice.end must be a finite number');
  }
}

function assertPadParams(params: Record<string, unknown>): void {
  if (!isOptionalFiniteNumber(params.count)) {
    throw new IpcValidationError('pad.count must be a finite number');
  }
  if (!isOptionalString(params.char)) {
    throw new IpcValidationError('pad.char must be a string');
  }
  if (!isValidPadPosition(params.position)) {
    throw new IpcValidationError("pad.position must be 'start' or 'end'");
  }
}

function isValidFileEntry(file: unknown): boolean {
  return (
    isPlainObject(file) &&
    isNonEmptyString(file.id) &&
    typeof file.name === 'string'
  );
}

function assertFilesPayload(files: unknown): void {
  if (!Array.isArray(files)) {
    throw new IpcValidationError('files must be an array');
  }
  files.forEach((file, index) => {
    if (!isValidFileEntry(file)) {
      throw new IpcValidationError(
        `files[${index}] must have a non-empty string id and string name`
      );
    }
  });
}

export function assertExecuteOperationRequest(
  operation: unknown,
  params: unknown,
  files: unknown
): void {
  if (!isRenameOperation(operation)) {
    throw new IpcValidationError(`Unsupported operation: ${String(operation)}`);
  }
  if (!isPlainObject(params)) {
    throw new IpcValidationError('params must be an object');
  }

  if (operation === 'replace') {
    assertReplaceParams(params);
  } else if (operation === 'slice') {
    assertSliceParams(params);
  } else {
    assertPadParams(params);
  }

  assertFilesPayload(files);
}

export function assertUndoRenameRequest(fileId: unknown, oldName: unknown): void {
  if (!isNonEmptyString(fileId)) {
    throw new IpcValidationError('fileId must be a non-empty string');
  }
  if (!isNonEmptyString(oldName)) {
    throw new IpcValidationError('oldName must be a non-empty string');
  }
}

export function assertShowSubmenuRequest(
  menuLabel: unknown,
  x: unknown,
  y: unknown
): void {
  if (typeof menuLabel !== 'string') {
    throw new IpcValidationError('menuLabel must be a string');
  }
  if (
    typeof x !== 'number' ||
    !Number.isFinite(x) ||
    typeof y !== 'number' ||
    !Number.isFinite(y)
  ) {
    throw new IpcValidationError('x and y must be finite numbers');
  }
}
