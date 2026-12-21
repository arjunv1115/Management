import type { ApiError } from '@/types';
import { SIMULATE_FAILURE_KEY } from '@/constants';

export class MockApiError extends Error implements ApiError {
  code: string;
  details?: Record<string, string>;

  constructor(code: string, message: string, details?: Record<string, string>) {
    super(message);
    this.name = 'MockApiError';
    this.code = code;
    this.details = details;
  }
}

export function isSimulateFailureEnabled(): boolean {
  try {
    return localStorage.getItem(SIMULATE_FAILURE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setSimulateFailureEnabled(enabled: boolean): void {
  try {
    if (enabled) {
      localStorage.setItem(SIMULATE_FAILURE_KEY, 'true');
    } else {
      localStorage.removeItem(SIMULATE_FAILURE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function maybeSimulateFailure(operationName: string): void {
  if (isSimulateFailureEnabled()) {
    throw new MockApiError(
      'SIMULATED_FAILURE',
      `Simulated API failure during "${operationName}". Disable failure simulation or click Retry.`
    );
  }
}
