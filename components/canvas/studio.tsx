'use client';

import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
  DrawerTrigger,
} from '@ui-sdk/react/drawer';
import {
  Resizable,
  ResizableHandle,
  ResizablePanel,
} from '@ui-sdk/react/resizable';
import { GripVertical, SlidersHorizontal, X } from 'lucide-react';
import dynamic from 'next/dynamic';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type ReactNode,
} from 'react';

import { StorageProvider } from '@/components/media-upload';
import { FieldSet } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import { Progress, ProgressLabel } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { toast } from '@/components/ui/toast';
import { previewLink } from '@/lib/designs/preview-link';
import type { StudioModel } from '@/lib/designs/studio';
import { resolveThemeConfig } from '@/lib/designs/theme-config';
import { previewVersion, switchVersion } from './actions';
import { Composer, useComposerState } from './composer';
import { PreviewControls, type View } from './controls';
import { EditorPanel, useDraft } from './editor';
import type { PreviewStyle } from './frame';
import { useGeneration } from './generate';
import { HistorySheet } from './history';
import { Toolbar } from './toolbar';

const Frame = dynamic(() => import('./frame').then((m) => m.CanvasFrame), {
  ssr: false,
});
const desktop = '(min-width: 1024px)';
const reducedMotionQuery = '(prefers-reduced-motion: reduce)';
function useMediaQuery(query: string) {
  const subscribeQuery = useCallback(
    (change: () => void) => {
      if (typeof window.matchMedia !== 'function') return () => {};
      const media = window.matchMedia(query);
      media.addEventListener('change', change);
      return () => media.removeEventListener('change', change);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribeQuery,
    () =>
      typeof window.matchMedia === 'function' &&
      window.matchMedia(query).matches,
    () => false,
  );
}

function GenerationProgress({
  message,
  progress,
}: Pick<ReturnType<typeof useGeneration>, 'message' | 'progress'>) {
  return (
    <div
      role="status"
      aria-atomic="true"
      className="w-full max-w-7xl text-sm empty:hidden">
      {progress === null ? (
        message
      ) : (
        <Progress
          value={progress}
          className="gap-1 **:data-[slot=progress-track]:h-1 motion-reduce:[&_[data-slot=progress-track]>*]:transition-none">
          <ProgressLabel>{message}</ProgressLabel>
        </Progress>
      )}
    </div>
  );
}
function Workspace({
  status,
  controls,
  children,
  open,
  setOpen,
}: {
  controls: ReactNode;
  status: ReactNode;
  children: ReactNode;
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const wide = useMediaQuery(desktop);
  const preview = (
    <div className="bg-muted flex size-full flex-col items-center justify-center gap-2 lg:p-4">
      {(wide || !open) && status}
      {children}
    </div>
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
        <ResizablePanel minSize="360px">{preview}</ResizablePanel>
      </Resizable>
    );
  return (
    <>
      <div className="min-h-0 flex-1">{preview}</div>
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerTrigger render={<Button className="w-full" />}>
          <SlidersHorizontal data-icon="inline-start" />
          Edit Design
        </DrawerTrigger>
        <DrawerBackdrop className="bg-foreground/30" />
        <DrawerContent
          keepMounted
          className="bg-background text-foreground flex max-h-5/6 w-full flex-col gap-2 p-4">
          <div className="flex items-center justify-between">
            <DrawerTitle>AI Design Canvas</DrawerTitle>
            <DrawerClose
              aria-label="Close controls"
              render={<Button variant="ghost" size="icon-sm" />}>
              <X />
            </DrawerClose>
          </div>
          {open && status}
          <div className="min-h-0 flex-1 overflow-y-auto pb-4">{controls}</div>
        </DrawerContent>
      </Drawer>
    </>
  );
}

export function Studio({ studio }: { studio: StudioModel }) {
  const [view, setView] = useState<View>({
    mobile: false,
    demo: !studio.weddingId,
    page: 'home',
  });
  const [open, setOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  useLayoutEffect(
    () => () => {
      setOpen(false);
      setHistoryOpen(false);
    },
    [],
  );
  const generation = useGeneration(studio);
  const status = (
    <GenerationProgress
      message={generation.message}
      progress={generation.progress}
    />
  );
  const composer = useComposerState(studio.references);
  const [colorsOpen, setColorsOpen] = useState(true);
  const [focusColorsTick, setFocusColorsTick] = useState(0);
  const colorsRef = useRef<HTMLDivElement | null>(null);
  const { preview, setPreview, update, style, working } = usePreview(
    studio.working,
  );
  const draft = useDraft(studio.working, update);
  const [replayKey, setReplayKey] = useState(0);
  const reducedMotion = useMediaQuery(reducedMotionQuery);
  const canReplayMotion =
    resolveThemeConfig(style.themeConfig).motion !== 'none' && !reducedMotion;
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!focusColorsTick || !colorsOpen) return;
    const container = colorsRef.current;
    if (!container) return;
    container.scrollIntoView?.({ block: 'nearest' });
    const target =
      container.querySelector<HTMLElement>(
        '[role="switch"], button, input, select, textarea',
      ) ?? container;
    target.focus();
  }, [focusColorsTick, colorsOpen]);

  const openPalette = useCallback(() => {
    setColorsOpen(true);
    setFocusColorsTick((tick) => tick + 1);
  }, []);

  function select(id: string) {
    if (generation.busy) return;
    start(async () => {
      const error = await switchVersion({
        weddingId: studio.weddingId,
        designId: studio.designId,
        versionId: id,
      });
      if (error) {
        toast.error(error);
        return;
      }
      setPreview(null);
      setHistoryOpen(false);
      setOpen(false);
    });
  }
  function inspect(id: string) {
    start(async () => {
      const style = await previewVersion({
        weddingId: studio.weddingId,
        designId: studio.designId,
        versionId: id,
      });
      if (!style) {
        toast.error('Could not preview this version.');
        return;
      }
      setPreview(style);
      setHistoryOpen(false);
      setOpen(false);
    });
  }
  const href = previewLink(studio.weddingId, style.id, view.demo, view.page);
  const controls = (
    <FieldSet
      disabled={generation.busy}
      inert={generation.busy}
      className="flex min-w-0 flex-col gap-5">
      <StorageProvider images={[]} full={studio.usage >= 50}>
        <Composer
          locale={studio.structure.locale}
          designId={studio.designId}
          references={studio.references}
          parent={working}
          preview={draft.dirty ? draft.snapshot : undefined}
          weddingId={studio.weddingId}
          generation={generation}
          blocked={
            pending ||
            !!preview ||
            draft.pasting ||
            draft.saving ||
            (draft.dirty && !draft.result?.ok)
          }
          full={studio.versions.length >= 50}
          credits={studio.credits}
          usage={studio.usage}
          state={composer}
          onOpenPalette={openPalette}
        />
      </StorageProvider>
      <Separator />
      <EditorPanel
        designId={studio.designId}
        version={studio.working}
        structure={studio.structure}
        full={studio.versions.length >= 50}
        draft={draft}
        palette={composer.palette}
        onPaletteChange={composer.setPalette}
        colorsOpen={colorsOpen}
        onColorsOpenChange={setColorsOpen}
        colorsRef={colorsRef}
      />
    </FieldSet>
  );
  return (
    <>
      <Toolbar
        busy={generation.busy}
        selected={style.id}
        studio={studio}
        href={href}
        unsaved={draft.dirty}
        canReplayMotion={canReplayMotion}
        onReplayMotion={() => {
          if (canReplayMotion) setReplayKey((key) => key + 1);
        }}
        history={
          <HistorySheet
            studio={studio}
            open={historyOpen}
            onOpenChange={setHistoryOpen}
            pending={pending}
            busy={generation.busy}
            unsaved={draft.dirty}
            select={select}
            preview={inspect}
          />
        }
      />
      <PreviewControls
        demoOnly={!studio.weddingId}
        view={view}
        onChange={setView}
      />
      <Workspace
        status={status}
        controls={controls}
        open={open}
        setOpen={setOpen}>
        {preview && (
          <Button variant="outline" size="sm" onClick={() => setPreview(null)}>
            Previewing v{preview.version_number} · Return to working version
          </Button>
        )}
        <div
          data-mobile={view.mobile}
          className="bg-background min-h-0 w-full max-w-7xl flex-1 shadow-sm data-[mobile=true]:max-w-97.5">
          <Frame
            wedding={studio.wedding}
            style={style}
            baseCss={studio.baseCss}
            page={view.page}
            demo={view.demo}
            replayKey={replayKey}
          />
        </div>
      </Workspace>
    </>
  );
}

function usePreview(version: StudioModel['working']) {
  const [draft, setDraft] = useState<
    | ({
        id: string;
      } & PreviewStyle)
    | null
  >(null);
  const [working, remember] = useState(version.id);
  const [preview, setPreview] =
    useState<Awaited<ReturnType<typeof previewVersion>>>(null);
  if (working !== version.id) {
    remember(version.id);
    setPreview(null);
    setDraft(null);
  }
  const update = useCallback(
    (style: PreviewStyle) => {
      setPreview(null);
      setDraft({ ...style, id: working });
    },
    [working],
  );
  const style = preview ?? draft ?? version;
  return { preview, setPreview, update, style, working };
}
