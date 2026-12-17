import { BarePageShell } from '@/components/bare-page-shell';

export const instant = false;

export default function PreviewCanvasPage() {
  return (
    <BarePageShell
      title="AI Design Canvas Preview"
      description="Isolated iframe document for live Design Version previews."
    />
  );
}
