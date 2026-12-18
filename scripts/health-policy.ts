import { z } from 'zod';

const population = z.object({ max: z.number().nullable() });
const health = z.object({
  kind: z.literal('health'),
  sections: z
    .array(z.string())
    .refine(
      (sections) =>
        sections.includes('targets') && sections.includes('complexity'),
    ),
  // Fallow omits arrays with no entries even when the section ran.
  targets: z
    .array(z.object({ path: z.string(), recommendation: z.string() }))
    .default([]),
  large_functions: z
    .array(
      z.object({ path: z.string(), name: z.string(), line_count: z.number() }),
    )
    .default([]),
  vital_signs: z.object({
    cyclomatic_population: z.object({
      functions: population,
      modules: population,
      templates: population,
    }),
  }),
});

// The CLI's exit status alone doesn't enforce history-based targets or unit size.
export function checkHealth(input: unknown) {
  const report = health.parse(input);
  const failures = report.targets.map((t) => t.path + ': ' + t.recommendation);
  for (const fn of report.large_functions) {
    if (fn.line_count > 400)
      failures.push(
        `${fn.path}: ${fn.name} spans ${fn.line_count} lines (limit 400)`,
      );
  }
  for (const [kind, { max }] of Object.entries(
    report.vital_signs.cyclomatic_population,
  )) {
    if (max !== null && max > 10)
      failures.push(`${kind}: peak cyclomatic complexity ${max} (limit 10)`);
  }
  return failures;
}
