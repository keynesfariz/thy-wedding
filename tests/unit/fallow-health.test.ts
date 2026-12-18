import { describe, expect, it } from 'vitest';
import { checkHealth } from '../../scripts/health-policy';

const report = {
  kind: 'health',
  sections: ['targets', 'complexity'],
  targets: [],
  findings: [],
  large_functions: [{ path: 'example.ts', name: 'render', line_count: 400 }],
  vital_signs: {
    cyclomatic_population: {
      functions: { max: 10 },
      modules: { max: 10 },
      templates: { max: null },
    },
  },
};

describe('Fallow health gate', () => {
  it('accepts the exact limits and ignores missing template populations', () => {
    expect(checkHealth(report)).toEqual([]);
  });
  it('rejects advisory targets even when the CLI exits successfully', () => {
    expect(
      checkHealth({
        ...report,
        targets: [{ path: 'wizard.tsx', recommendation: 'Reduce coupling' }],
      }),
    ).toContainEqual(expect.stringContaining('wizard.tsx'));
  });
  it('rejects a function longer than 400 lines', () => {
    expect(
      checkHealth({
        ...report,
        large_functions: [{ ...report.large_functions[0], line_count: 401 }],
      }),
    ).toContainEqual(expect.stringContaining('401'));
  });
  it.each(['functions', 'modules', 'templates'])(
    'checks cyclomatic units in %s',
    (kind) => {
      const population = {
        ...report.vital_signs.cyclomatic_population,
        [kind]: { max: 11 },
      };
      expect(
        checkHealth({
          ...report,
          vital_signs: { cyclomatic_population: population },
        }),
      ).toContainEqual(expect.stringContaining(kind));
    },
  );
  it('accepts omitted empty arrays only for requested sections', () => {
    expect(
      checkHealth({
        ...report,
        targets: undefined,
        large_functions: undefined,
      }),
    ).toEqual([]);
    expect(() =>
      checkHealth({ ...report, sections: ['complexity'] }),
    ).toThrow();
  });
  it('fails closed for an incomplete report', () => {
    expect(() => checkHealth({ kind: 'health' })).toThrow();
  });
});
