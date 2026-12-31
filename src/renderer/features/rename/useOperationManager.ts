import { useState, useEffect } from 'react';
import { useAppDispatch } from '@/app/hooks';
import type { RenameOperationType, RenameParams } from '@shared/contracts/ipc';
import { setSlicePreview, setOperationPreview } from './operationSlice';

export const useOperationManager = () => {
  const dispatch = useAppDispatch();
  const [operation, setOperation] = useState<RenameOperationType | ''>('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  // Form states
  const [replaceTarget, setReplaceTarget] = useState('');
  const [replaceWith, setReplaceWith] = useState('');
  const [sliceStart, setSliceStart] = useState(0);
  const [sliceEnd, setSliceEnd] = useState(0);
  const [padCount, setPadCount] = useState('');

  const toggleDropdown = () => setIsDropdownOpen(!isDropdownOpen);

  const selectOperation = (op: RenameOperationType) => {
    setOperation(op);
    setIsDropdownOpen(false);
    if (op !== 'slice') dispatch(setSlicePreview({ active: false }));
  };

  // Single place that maps form state to the params shape understood by the
  // shared rename domain (used for both preview and execution).
  const buildOperationParams = (): RenameParams => {
    if (operation === 'replace') {
      return { search: replaceTarget, replace: replaceWith };
    }
    if (operation === 'slice') {
      return { start: sliceStart, end: sliceEnd || undefined };
    }
    if (operation === 'pad') {
      return { position: 'start', count: Number.parseInt(padCount, 10), char: '0' };
    }
    return {};
  };

  // Sync operation state to Redux for general previews
  useEffect(() => {
    if (!operation) {
      dispatch(setOperationPreview({ active: false, type: '', params: {} }));
      return;
    }

    dispatch(setOperationPreview({ active: true, type: operation, params: buildOperationParams() }));
  }, [operation, replaceTarget, replaceWith, sliceStart, sliceEnd, padCount, dispatch]);

  // Sync slice indices to Redux for specific slice UI
  useEffect(() => {
    if (operation === 'slice') {
      dispatch(setSlicePreview({ active: true, start: sliceStart, end: sliceEnd }));
    }
  }, [operation, sliceStart, sliceEnd, dispatch]);

  const getExecutionParams = (): RenameParams | null => {
    if (operation === 'replace' && !replaceTarget) return null;
    if (operation === 'pad' && !padCount) return null;
    if (!operation) return null;
    return buildOperationParams();
  };

  return {
    operation,
    isDropdownOpen,
    toggleDropdown,
    selectOperation,
    params: {
      replaceTarget, setReplaceTarget,
      replaceWith, setReplaceWith,
      sliceStart, setSliceStart,
      sliceEnd, setSliceEnd,
      padCount, setPadCount,
    },
    getExecutionParams,
  };
};
