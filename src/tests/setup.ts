import '@testing-library/jest-dom';
import { beforeEach } from 'vitest';
import { setApiDelayEnabled } from '@/api/mock/delay';
import { resetDatabase } from '@/api/mock/storage';
import { setSimulateFailureEnabled } from '@/api/mock/errors';

function createMemoryStorage(): Storage {
  let store: Record<string, string> = {};
  return {
    get length() {
      return Object.keys(store).length;
    },
    clear() {
      store = {};
    },
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
    },
    key(index: number) {
      return Object.keys(store)[index] ?? null;
    },
    removeItem(key: string) {
      delete store[key];
    },
    setItem(key: string, value: string) {
      store[key] = String(value);
    },
  };
}

if (typeof globalThis.localStorage === 'undefined') {
  const mem = createMemoryStorage();
  Object.defineProperty(globalThis, 'localStorage', {
    value: mem,
    writable: true,
    configurable: true,
  });
}

beforeEach(() => {
  localStorage.clear();
  setApiDelayEnabled(false);
  setSimulateFailureEnabled(false);
  resetDatabase();
});
