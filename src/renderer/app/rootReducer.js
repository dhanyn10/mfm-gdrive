import { combineReducers } from '@reduxjs/toolkit';
import { authReducer } from '@/features/auth';
import { driveReducer } from '@/features/drive';
import { layoutReducer } from '@/features/layout';
import { operationReducer } from '@/features/rename';
import { notificationsReducer } from '@/features/notifications';

export const rootReducer = combineReducers({
  auth: authReducer,
  drive: driveReducer,
  layout: layoutReducer,
  rename: operationReducer,
  notifications: notificationsReducer,
});
