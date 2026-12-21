let delayEnabled = true;

export function setApiDelayEnabled(enabled: boolean): void {
  delayEnabled = enabled;
}

export async function simulateDelay(): Promise<void> {
  if (!delayEnabled) return;
  const ms = 300 + Math.floor(Math.random() * 500);
  await new Promise((resolve) => setTimeout(resolve, ms));
}
