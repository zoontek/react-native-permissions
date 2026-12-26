import type {Contract} from './contract';
import {RESULTS} from './results';
import type {PermissionStatus} from './types';
import {
  canScheduleExactAlarms,
  canUseFullScreenIntent,
  checkLocationAccuracy,
  openContactPicker,
  openPhotoPicker,
  requestLocationAccuracy,
} from './unsupportedMethods';

const openSettings: Contract['openSettings'] = async () => {
  throw new Error('Not supported on this platform');
};

const check: Contract['check'] = async () => {
  return RESULTS.UNAVAILABLE;
};

const checkNotifications: Contract['checkNotifications'] = async () => {
  return {status: RESULTS.UNAVAILABLE, settings: {}};
};

const checkMultiple: Contract['checkMultiple'] = async (permissions) => {
  const output: Record<string, PermissionStatus> = {};

  for (const permission of permissions) {
    output[permission] = RESULTS.UNAVAILABLE;
  }

  return output as Awaited<ReturnType<Contract['checkMultiple']>>;
};

export const methods: Contract = {
  canScheduleExactAlarms,
  canUseFullScreenIntent,
  check,
  checkLocationAccuracy,
  checkMultiple,
  checkNotifications,
  openContactPicker,
  openPhotoPicker,
  openSettings,
  request: check,
  requestLocationAccuracy,
  requestMultiple: checkMultiple,
  requestNotifications: checkNotifications,
};
