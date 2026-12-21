import { STORAGE_KEY, STORAGE_VERSION } from '@/constants';
import type { MockDatabase } from './database';
import { createSeedDatabase } from './seed';

let memoryFallback: MockDatabase | null = null;

function cloneDatabase(db: MockDatabase): MockDatabase {
  return JSON.parse(JSON.stringify(db)) as MockDatabase;
}

export function loadDatabase(): MockDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MockDatabase;
      if (parsed && parsed.version === STORAGE_VERSION && Array.isArray(parsed.items)) {
        return parsed;
      }
    }
    const seeded = createSeedDatabase();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
    return seeded;
  } catch {
    if (!memoryFallback) {
      memoryFallback = createSeedDatabase();
    }
    return cloneDatabase(memoryFallback);
  }
}

export function saveDatabase(db: MockDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    memoryFallback = cloneDatabase(db);
  }
}

export function resetDatabase(): MockDatabase {
  const seeded = createSeedDatabase();
  saveDatabase(seeded);
  return seeded;
}

/**
 * Executes a state mutation atomically.
 * If an error is thrown inside `mutator`, changes are rolled back and not persisted.
 */
export function withTransaction<T>(mutator: (db: MockDatabase) => T): T {
  const original = loadDatabase();
  const workingCopy = cloneDatabase(original);
  const result = mutator(workingCopy);
  saveDatabase(workingCopy);
  return result;
}
