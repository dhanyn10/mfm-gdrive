/**
 * Pure filename rename operations shared by the main process (execution)
 * and the renderer (preview).
 *
 * Rules:
 * - No Electron, React, DOM or Node imports in this file.
 * - This is the single source of truth for how a filename is transformed.
 * - Both preview and execution must call `getRenamedFileName`.
 */

export function replaceText(originalName, search, replacement = '') {
  if (!search) return originalName;
  return originalName.replaceAll(search, replacement || '');
}

export function sliceText(originalName, startNum, endNum) {
  if (startNum === undefined || startNum === null) return originalName;
  if (endNum === undefined || endNum === null) {
    return originalName.slice(0, startNum);
  }
  return originalName.slice(0, startNum) + originalName.slice(endNum);
}

export function padText(originalName, targetLength, padChar, position = 'start') {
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
 *
 * @param {string} originalName
 * @param {'replace' | 'slice' | 'pad' | string} operation
 * @param {object} [params]
 * @param {string} [params.search]
 * @param {string} [params.replace]
 * @param {number} [params.start]
 * @param {number} [params.end]
 * @param {number} [params.count]
 * @param {string} [params.char]
 * @param {'start' | 'end'} [params.position]
 * @returns {string}
 */
export function getRenamedFileName(originalName, operation, params = {}) {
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
