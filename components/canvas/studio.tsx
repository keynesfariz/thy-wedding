'use client';

import dynamic from 'next/dynamic';
import {
  useState,
  useTransition,
  useSyncExternalStore,
  useLayoutEffect,
  type ReactNode,
} from 'react';
import {
  Drawer,
  DrawerBackdrop,
  DrawerTrigger,
  DrawerContent,
  DrawerTitle,
  DrawerClose,
} from '@ui-sdk/react/drawer';
import {
  Resizable,
  ResizablePanel,
  ResizableHandle,
} from '@ui-sdk/react/resizable';
import { X, GripVertical, SlidersHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { toast } from '@/components/ui/toast';
import type { StudioModel } from '@/lib/designs/studio';
import { previewLink } from '@/lib/designs/preview-link';
import { previewVersion, switchVersion } from './actions';
import { Toolbar } from './toolbar';
import { History } from './history';
import { PreviewControls, type View } from './controls';

const Frame = dynamic(() => import('./frame').then((m) => m.CanvasFrame), {
  ssr: false,
});
const desktop = '(min-width: 1024px)';
function subscribe(change: () => void) {
  const media = window.matchMedia(desktop);
  media.addEventListener('change', change);
  return () => media.removeEventListener('change', change);
}

function Workspace({
  controls,
  children,
  open,
  setOpen,
}: {
  controls: ReactNode;
  children: ReactNode;
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const wide = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(desktop).matches,
    () => false,
  );
  if (wide)
    return (
      <Resizable className="min-h-0 flex-1">
        <ResizablePanel defaultSize="430px" minSize="330px" maxSize="60%">
          <div className="h-full overflow-y-auto p-4">{controls}</div>
        </ResizablePanel>
        <ResizableHandle
          aria-label="Resize controls"
          className="bg-border focus-visible:bg-ring flex w-3 items-center justify-center">
          <GripVertical aria-hidden />
        </ResizableHandle>
        <ResizablePanel minSize="360px">{children}</ResizablePanel>
      </Resizable>
    );
  return (
    <>
      <div className="min-h-0 flex-1">{children}</div>
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerTrigger render={<Button className="w-full" />}>
          <SlidersHorizontal data-icon="inline-start" />
          Edit Design
        </DrawerTrigger>
        <DrawerBackdrop className="bg-foreground/30" />
        <DrawerContent
          keepMounted
          className="bg-background text-foreground flex max-h-[85dvh] w-full flex-col gap-2 p-4">
          <div className="flex items-center justify-between">
            <DrawerTitle>AI Design Canvas</DrawerTitle>
            <DrawerClose
              aria-label="Close controls"
              render={<Button variant="ghost" size="icon-sm" />}>
              <X />
            </DrawerClose>
          </div>
          <div className="overflow-y-auto pb-4">{controls}</div>
        </DrawerContent>
      </Drawer>
    </>
  );
}

export function Studio({ studio }: { studio: StudioModel }) {
  const [view, setView] = useState<View>({
    mobile: false,
    demo: false,
    page: 'home',
  });
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => () => setOpen(false), []);
  const [preview, setPreview] =
    useState<Awaited<ReturnType<typeof previewVersion>>>(null);
  const [pending, start] = useTransition();
  function select(id: string) {
    start(async () => {
      const error = await switchVersion(studio.weddingId, studio.designId, id);
      if (error) {
        toast.error(error);
        return;
      }
      setPreview(null);
      setOpen(false);
    });
  }
  function inspect(id: string) {
    start(async () => {
      const style = await previewVersion(studio.weddingId, studio.designId, id);
      if (!style) {
        toast.error('Could not preview this version.');
        return;
      }
      setPreview(style);
      setOpen(false);
    });
  }
  const style = preview ?? studio.working;
  const href = previewLink(studio.weddingId, style.id, view.demo, view.page);
  const controls = (
    <Tabs defaultValue="history" aria-label="Design controls">
      <TabsList aria-label="Design tools">
        <TabsTrigger value="ai">AI Prompt</TabsTrigger>
        <TabsTrigger value="customize">Customize &amp; CSS</TabsTrigger>
        <TabsTrigger value="history">History</TabsTrigger>
      </TabsList>
      <TabsContent value="ai">
        <p>Generate a new version from the working Design.</p>
      </TabsContent>
      <TabsContent value="customize">
        <p>Customize the working version for 0 AI Credits.</p>
      </TabsContent>
      <TabsContent value="history">
        <History
          studio={studio}
          pending={pending}
          select={select}
          preview={inspect}
        />
      </TabsContent>
    </Tabs>
  );
  return (
    <>
      <Toolbar
        selected={style.id}
        studio={studio}
        href={href}
        pending={pending}
        select={select}
      />
      <PreviewControls view={view} onChange={setView} />
      <Workspace controls={controls} open={open} setOpen={setOpen}>
        <div className="bg-muted flex size-full flex-col items-center justify-center gap-2 lg:p-4">
          {preview && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPreview(null)}>
              Previewing v{preview.version_number} · Return to working version
            </Button>
          )}
          <div
            className={cn(
              'bg-background min-h-0 w-full flex-1 shadow-sm',
              view.mobile ? 'max-w-[390px]' : 'max-w-[1280px]',
            )}>
            <Frame
              wedding={studio.wedding}
              style={style}
              baseCss={studio.baseCss}
              page={view.page}
              demo={view.demo}
            />
          </div>
        </div>
      </Workspace>
    </>
  );
}
