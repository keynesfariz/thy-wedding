import { after } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { geminiModels, generateDesign } from './gemini';
import { terminal, type GenerationEvent } from './generation';
import { statusOf } from './runs';

function settlement(
  runId: string,
  designId: string,
  send: (event: GenerationEvent) => void,
): Parameters<typeof generateDesign>[2] {
  const admin = createSupabaseAdminClient();
  const update = async (
    fields: import('@/lib/supabase/database.types').TablesUpdate<'generation_runs'>,
  ) =>
    admin
      .from('generation_runs')
      .update(fields)
      .eq('id', runId)
      .eq('status', 'running')
      .select('id')
      .single()
      .throwOnError();
  return {
    async phase(phase) {
      await update({ phase });
      send({ phase, runId });
    },
    async complete(result, stats) {
      await update(stats);
      const { data } = await admin
        .rpc('complete_generation', { p_run_id: runId, p_result: result })
        .single()
        .throwOnError();
      send({ phase: 'completed', runId, versionId: data.saved });
    },
    async refund(code, stats, detail) {
      const settled = await statusOf(admin, designId, runId).catch(() => null);
      if (terminal(settled)) return send(settled);
      console.error(
        JSON.stringify({
          event: 'generation_failed',
          runId,
          designId,
          errorCode: code,
          errorDetail: detail ?? null,
          model: stats.model_used,
          repairRetry: stats.repair_retry_triggered,
          sanitizerWarnings: stats.sanitizer_warnings_count,
          latencyMs: stats.latency_ms,
        }),
      );
      await update(stats).catch(() => undefined);
      await admin.rpc('refund_generation_credit', {
        p_run_id: runId,
        p_error_code: code,
        p_error_detail: detail,
      });
      // A lost completion response can still mean success. Trust committed state.
      const event = await statusOf(admin, designId, runId);
      if (terminal(event)) send(event);
    },
  };
}
export function generationStream(
  runId: string,
  designId: string,
  brief: Parameters<typeof generateDesign>[0],
) {
  let cancelled = false;
  const stream = new ReadableStream({
    start(controller) {
      const send = (event: GenerationEvent) => {
        if (!cancelled)
          controller.enqueue(
            new TextEncoder().encode(JSON.stringify(event) + '\n'),
          );
      };
      send({ phase: 'reserving_credit', runId });
      const task = generateDesign(
        brief,
        geminiModels(),
        settlement(runId, designId, send),
      );
      // The request can disappear while a model is running. Extend execution through settlement.
      after(task);
      return task.then(() => {
        if (!cancelled) controller.close();
      });
    },
    cancel() {
      cancelled = true;
    },
  });
  return new Response(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson',
      'Cache-Control': 'no-store',
      'X-Accel-Buffering': 'no',
      'X-Generation-Run': runId,
    },
  });
}
