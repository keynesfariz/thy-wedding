'use client';

import Link from 'next/link';
import { HardDrive, Sparkles } from 'lucide-react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useSaasShell } from '@/components/saas-shell-state';

const STORAGE_LIMIT_MB = 50;
const STORAGE_WARNING_MB = 40;

type SidebarResourcesProps = {
  credits: {
    starter: number;
    wallet: number;
  };
  storage: {
    mb: number;
    label: string;
  };
  mediaHref: string;
  accountHref?: string;
};

function RailResources({
  totalCredits,
  creditsBreakdown,
  storageLabel,
  storageWarning,
  mediaHref,
  accountHref,
  onNavigate,
}: {
  totalCredits: number;
  creditsBreakdown: string;
  storageLabel: string;
  storageWarning: boolean;
  mediaHref: string;
  accountHref: string;
  onNavigate: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-1">
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-muted-foreground hover:bg-muted/60 hover:text-foreground size-9"
              render={
                <Link
                  href={accountHref}
                  aria-label={`AI Credits: ${totalCredits} remaining`}
                  onNavigate={onNavigate}
                />
              }
            />
          }>
          <Sparkles className="size-4" aria-hidden="true" />
        </TooltipTrigger>
        <TooltipContent side="right" className="flex flex-col items-start">
          <span className="font-medium">AI Credits: {totalCredits}</span>
          <span className="text-background/75">{creditsBreakdown}</span>
        </TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-muted-foreground hover:bg-muted/60 hover:text-foreground relative size-9"
              render={
                <Link
                  href={mediaHref}
                  aria-label={`Storage: ${storageLabel}`}
                  onNavigate={onNavigate}
                />
              }
            />
          }>
          <HardDrive className="size-4" aria-hidden="true" />
          {storageWarning && (
            <span
              data-testid="storage-warning-dot"
              className="bg-destructive absolute top-1.5 right-1.5 size-2 rounded-full"
              aria-hidden="true"
            />
          )}
        </TooltipTrigger>
        <TooltipContent side="right" className="flex flex-col items-start">
          <span className="font-medium">Storage: {storageLabel}</span>
          {storageWarning && (
            <span className="text-background/75">
              Approaching 50 MB wedding quota
            </span>
          )}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}

export function SidebarResources({
  credits,
  storage,
  mediaHref,
  accountHref = '/dashboard/account',
}: SidebarResourcesProps) {
  const { collapsed, closeMobile } = useSaasShell();
  const totalCredits = credits.starter + credits.wallet;
  const creditsBreakdown = `${credits.starter} starter · ${credits.wallet} wallet`;
  const storageWarning = storage.mb >= STORAGE_WARNING_MB;

  if (collapsed) {
    return (
      <RailResources
        totalCredits={totalCredits}
        creditsBreakdown={creditsBreakdown}
        storageLabel={storage.label}
        storageWarning={storageWarning}
        mediaHref={mediaHref}
        accountHref={accountHref}
        onNavigate={closeMobile}
      />
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <Tooltip>
        <TooltipTrigger
          render={
            <Link
              href={accountHref}
              onNavigate={closeMobile}
              className="text-muted-foreground hover:bg-muted/60 hover:text-foreground focus-visible:ring-ring flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs transition-colors outline-none focus-visible:ring-2"
            />
          }>
          <span className="flex min-w-0 items-center gap-2 font-medium">
            <Sparkles className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">AI Credits</span>
          </span>
          <span className="text-foreground shrink-0 font-medium tabular-nums">
            {totalCredits}
          </span>
        </TooltipTrigger>
        <TooltipContent side="right">{creditsBreakdown}</TooltipContent>
      </Tooltip>

      <Link
        href={mediaHref}
        onNavigate={closeMobile}
        className="text-muted-foreground hover:bg-muted/60 hover:text-foreground focus-visible:ring-ring flex flex-col gap-1.5 rounded-lg px-2.5 py-1.5 text-xs transition-colors outline-none focus-visible:ring-2">
        <span className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-2 font-medium">
            <HardDrive className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Storage</span>
          </span>
          <span
            className={cn(
              'shrink-0 font-medium tabular-nums',
              storageWarning ? 'text-destructive' : 'text-foreground',
            )}>
            {storage.label}
          </span>
        </span>
        <Progress
          aria-label="Storage usage"
          max={STORAGE_LIMIT_MB}
          value={Math.min(STORAGE_LIMIT_MB, storage.mb)}
          className={cn(
            'gap-0 **:data-[slot=progress-track]:h-1.5',
            storageWarning &&
              '**:data-[slot=progress-indicator]:bg-destructive',
          )}
        />
      </Link>
    </div>
  );
}
