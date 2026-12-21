import { admit, failure } from '@/lib/designs/access';
import { reserve } from '@/lib/designs/runs';
import { prepareBrief } from '@/lib/designs/brief';
import { generationStream } from '@/lib/designs/stream';
export async function POST(
  request: Request,
  ctx: RouteContext<'/api/designs/[versionId]/generate'>,
) {
  const { versionId: designId } = await ctx.params;
  const access = await admit(designId);
  if (access instanceof Response) return access;
  const input = await prepareBrief(request, access);
  if (!input) return failure(400, 'invalid_input');
  const run = await reserve(designId, access.actor, input.parent);
  return run instanceof Response
    ? run
    : generationStream(run, designId, input.brief);
}
