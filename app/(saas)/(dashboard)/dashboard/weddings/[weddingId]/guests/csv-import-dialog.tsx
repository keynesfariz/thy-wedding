'use client';

import { useState, useTransition } from 'react';
import { DownloadIcon, UploadIcon } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { toast } from '@/components/ui/toast';
import {
  buildCsvTemplate,
  validateCsvImport,
  type CsvImportValidationResult,
  type ParsedImportRow,
} from '@/lib/guests/csv';
import type { OccasionSummary } from '@/lib/guests/types';
import { importGuestsBatchAction } from './actions';

interface CsvImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  weddingId: string;
  slug: string;
  defaultMaxPax: number;
  occasions: OccasionSummary[];
}

function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function RowStatusCell({ row }: { row: ParsedImportRow }) {
  if (row.errors.length > 0) {
    return (
      <span className="text-destructive text-xs">{row.errors.join('; ')}</span>
    );
  }
  if (row.warnings.length > 0) {
    return (
      <span className="text-muted-foreground text-xs">
        {row.warnings.join('; ')}
      </span>
    );
  }
  return <Badge variant="outline">Ready</Badge>;
}

function ImportPreviewSection({
  preview,
}: {
  preview: CsvImportValidationResult;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2 text-xs">
        <Badge variant="default">{preview.validRows.length} valid</Badge>
        {preview.warningCount > 0 && (
          <Badge variant="secondary">{preview.warningCount} warnings</Badge>
        )}
        {preview.errorCount > 0 && (
          <Badge variant="destructive">
            {preview.errorCount} errors (skipped)
          </Badge>
        )}
      </div>

      <div className="max-h-64 overflow-auto border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Row</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Group</TableHead>
              <TableHead>Occasions</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {preview.rows.map((row) => (
              <TableRow key={row.rowNumber}>
                <TableCell className="tabular-nums">{row.rowNumber}</TableCell>
                <TableCell>{row.display_name || '—'}</TableCell>
                <TableCell>{row.group_label || '—'}</TableCell>
                <TableCell className="tabular-nums">
                  {row.occasions.length}
                </TableCell>
                <TableCell className="whitespace-normal">
                  <RowStatusCell row={row} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function mapValidImportRows(rows: ParsedImportRow[]) {
  return rows.map((row) => ({
    display_name: row.display_name,
    phone: row.phone,
    group_label: row.group_label,
    occasions: row.occasions,
  }));
}

async function submitImport(
  weddingId: string,
  preview: CsvImportValidationResult,
): Promise<string | null> {
  const rows = mapValidImportRows(preview.validRows);
  const result = await importGuestsBatchAction(weddingId, rows);
  if (result.error) return result.error;
  toast({
    type: 'success',
    title: `Imported ${result.importedCount ?? rows.length} guests`,
  });
  return null;
}

function CsvImportBody({
  preview,
  errorMessage,
  onDownloadTemplate,
  onFileChange,
}: {
  preview: CsvImportValidationResult | null;
  errorMessage: string | null;
  onDownloadTemplate: () => void;
  onFileChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onDownloadTemplate}>
          <DownloadIcon data-icon="inline-start" aria-hidden="true" />
          Download CSV Template
        </Button>
      </div>

      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="csv-upload-input">CSV File</FieldLabel>
          <Input
            id="csv-upload-input"
            type="file"
            accept=".csv,text/csv"
            onChange={onFileChange}
          />
          <FieldDescription>
            Use <code>yes</code> or a number <code>1–20</code> under each
            Occasion column to assign seats.
          </FieldDescription>
        </Field>
      </FieldGroup>

      {errorMessage && (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      {preview && !preview.headerError && (
        <ImportPreviewSection preview={preview} />
      )}
    </div>
  );
}

export function CsvImportDialog({
  open,
  onOpenChange,
  weddingId,
  slug,
  defaultMaxPax,
  occasions,
}: CsvImportDialogProps) {
  const [preview, setPreview] = useState<CsvImportValidationResult | null>(
    null,
  );
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    setServerError(null);
    const file = event.target.files?.[0];
    setPreview(
      file
        ? validateCsvImport(await file.text(), occasions, defaultMaxPax)
        : null,
    );
  }

  function handleCommitImport() {
    if (!preview || preview.validRows.length === 0) return;
    setServerError(null);
    const current = preview;
    startTransition(async () => {
      const error = await submitImport(weddingId, current);
      setServerError(error);
      if (error) return;
      setPreview(null);
      onOpenChange(false);
    });
  }

  const validCount = preview?.validRows.length ?? 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-svh overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Import Guests from CSV</DialogTitle>
          <DialogDescription>
            Download the template aligned to your current Occasions, fill in
            guests, and review the validation preview before importing.
          </DialogDescription>
        </DialogHeader>

        <CsvImportBody
          preview={preview}
          errorMessage={preview?.headerError ?? serverError}
          onDownloadTemplate={() =>
            downloadTextFile(
              `${slug}-guests-template.csv`,
              buildCsvTemplate(occasions, defaultMaxPax),
            )
          }
          onFileChange={handleFileChange}
        />

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={pending || validCount === 0}
            onClick={handleCommitImport}>
            <UploadIcon data-icon="inline-start" aria-hidden="true" />
            {pending ? 'Importing…' : `Import ${validCount} Valid Guests`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
