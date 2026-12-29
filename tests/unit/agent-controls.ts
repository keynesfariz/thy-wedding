import { expect } from 'vitest';
import { screen } from '@testing-library/react';
import type { createAgent } from '@ui-sdk/react/agent';

type Agent = ReturnType<typeof createAgent>;
type Control = readonly [name: string, value?: string];

export function expectNamedControls(agent: Agent) {
  const controls = agent
    .snapshot()
    .filter(
      (entry) =>
        !entry.offPage &&
        entry.component !== 'more' &&
        entry.component !== 'closed',
    );
  for (const entry of controls) {
    expect(
      entry.label,
      entry.component + ' ' + entry.ref + ' has no name',
    ).toBeTruthy();
  }
  for (const trigger of document.querySelectorAll(
    '[data-slot="tooltip-trigger"]',
  )) {
    const label =
      trigger.getAttribute('aria-label')?.trim() ||
      trigger.getAttribute('aria-labelledby')?.trim() ||
      trigger.textContent?.trim();
    expect(
      label,
      'tooltip trigger has no accessible name (add text or aria-label)',
    ).toBeTruthy();
  }
  return controls.map((entry) => entry.label);
}

export async function verifyAgentControls(
  agent: Agent,
  controls: readonly Control[],
) {
  const names = expectNamedControls(agent);
  for (const [ref] of controls) expect(names).toContain(ref);

  const result = await agent.act({
    steps: controls.map(([ref, value]) =>
      value === undefined
        ? { ref, action: 'press' }
        : { ref, action: 'setValue', args: [value] },
    ),
  });
  expect(result.ok, result.error?.message).toBe(true);

  for (const [ref, value] of controls) {
    if (value === undefined) continue;
    const control = screen.getByLabelText(ref);
    if (control.getAttribute('role') === 'combobox') {
      expect(control.textContent, ref).toBe(value);
    } else {
      expect(control, ref).toHaveProperty('value', value);
    }
  }
}
