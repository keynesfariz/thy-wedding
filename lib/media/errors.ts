type Operation =
  'reserve_media_upload' | 'confirm_media_upload' | 'weddings' | 'media_assets';
type Failure = { code: string; message: string };

function response(status: number, message: string) {
  return Response.json({ message }, { status });
}

export function mediaFailure(operation: Operation, { code, message }: Failure) {
  if (code === 'P0001') {
    switch (message) {
      case 'Storage full':
        return response(409, 'Storage limit reached');
      case 'Invalid media destination':
        return response(400, 'Unsupported upload');
      case 'Invalid reservation':
        return response(400, 'Invalid or expired reservation');
    }
  }
  if (code === '23514') return response(400, 'Unsupported upload');
  console.error({
    operation,
    code: /^(?:PGRST\d{3}|[A-Z0-9]{5})$/.test(code) ? code : 'unknown',
  });
  const offline = /^(08|PGRST00[0-3]$)/.test(code) || code === '';
  return response(
    503,
    offline
      ? 'Unable to connect to media service'
      : 'Media service unavailable',
  );
}
