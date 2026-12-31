/**
 * Pure filename rename operations shared by the main process (execution)
 * and the renderer (preview).
 *
 * Rules:
 * - No Electron, React, DOM or Node imports in this file.
 * - This is the single source of truth for how a filename is transformed.
 * - Both preview and execution must call `getRenamedFileName`.
 */
import type { RenameParams } from '../contracts/ipc';

export function replaceText(
  originalName: string,
  search?: string | null,
  replacement?: string | null
): string {
  if (!search) return originalName;
  return originalName.replaceAll(search, replacement || '');
}

export function sliceText(
  originalName: string,
  startNum?: number | null,
  endNum?: number | null
): string {
  if (startNum === undefined || startNum === null) return originalName;
  if (endNum === undefined || endNum === null) {
    return originalName.slice(0, startNum);
  }
  return originalName.slice(0, startNum) + originalName.slice(endNum);
}

export function padText(
  originalName: string,
  targetLength?: number | null,
  padChar?: string | null,
  position: 'start' | 'end' | null = 'start'
): string {
  if (!targetLength || !padChar) return originalName;

  return originalName.replaceAll(/\d+/g, (match) => {
    if (match.length >= targetLength) return match;
    if (position === 'start') {
      return match.padStart(targetLength, padChar);
    }
    return match.padEnd(targetLength, padChar);
  });
}

/**
 * Apply a rename operation to a single filename.
 */
export function getRenamedFileName(
  originalName: string,
  operation: string,
  params: RenameParams = {}
): string {
  const safeParams = params || {};

  switch (operation) {
    case 'replace':
      return replaceText(originalName, safeParams.search, safeParams.replace);
    case 'slice':
      return sliceText(originalName, safeParams.start, safeParams.end);
    case 'pad':
      return padText(originalName, safeParams.count, safeParams.char, safeParams.position);
    default:
      return originalName;
  }
}
