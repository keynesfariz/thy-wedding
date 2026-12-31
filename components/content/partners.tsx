'use client';

import { useId, useRef, useState, useTransition } from 'react';
import type { z } from 'zod';
import { partners as partnersSchema } from '@/lib/content/schema';
import { saveContent } from '@/lib/content/actions';
import {
  derivePartnerLabels,
  ROLE_SUGGESTIONS,
  type PartnerLabels,
} from '@/lib/content/partner-labels';
import { prunePortraits, useMediaDraft } from '@/components/media-upload';
import { ArrowLeftRight, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FieldGroup } from '@/components/ui/field';
import { TextField, type Media } from './fields';
import { IntegratedPortraitAvatar } from './integrated-portrait-avatar';
import type { Tables } from '@/lib/supabase/database.types';

type Partner = z.infer<typeof partnersSchema>[number];
type RequiredField = 'role_label' | 'full_name' | 'nickname';
type ErrorMap = Partial<Record<string, string>>;

const REQUIRED_FIELDS: readonly [RequiredField, keyof PartnerLabels][] = [
  ['role_label', 'role'],
  ['nickname', 'nickname'],
  ['full_name', 'fullName'],
];

function fieldKey(index: number, field: RequiredField) {
  return `${index}.${field}`;
}

function validatePartners(rows: Partner[], labels: PartnerLabels[]): ErrorMap {
  const errors: ErrorMap = {};
  rows.forEach((row, index) => {
    for (const [field, labelKey] of REQUIRED_FIELDS) {
      if (!row[field].trim()) {
        errors[fieldKey(index, field)] = `Enter ${labels[index][labelKey]}.`;
      }
    }
  });
  return errors;
}

const COMPARED_FIELDS: readonly (keyof Partner)[] = [
  'role_label',
  'full_name',
  'nickname',
  'social_handle',
  'parent_attribution',
  'photo_media_id',
];

function samePartner(a: Partner, b: Partner) {
  return COMPARED_FIELDS.every((key) => (a[key] ?? '') === (b[key] ?? ''));
}

function PartnerCard({
  index,
  item,
  labels,
  listId,
  media,
  errors,
  registerInput,
  onUpdate,
}: {
  index: number;
  item: Partner;
  labels: PartnerLabels;
  listId: string;
  media: Media;
  errors: ErrorMap;
  registerInput: (
    key: string,
    node: (HTMLInputElement & HTMLTextAreaElement) | null,
  ) => void;
  onUpdate: (fields: Partial<Partner>) => void;
}) {
  return (
    <Card
      className="min-w-0 wrap-anywhere"
      role="group"
      aria-label={labels.group}>
      <CardHeader className="flex items-center gap-4 border-b">
        <IntegratedPortraitAvatar
          media={media}
          category="partner"
          label={labels.portrait}
          value={item.photo_media_id}
          onChange={(photo_media_id) => onUpdate({ photo_media_id })}
        />
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>
              <h2>
                {item.nickname.trim() || item.full_name.trim() || labels.group}
              </h2>
            </CardTitle>
            <Badge className="h-auto max-w-full whitespace-normal">
              {item.role_label.trim() || 'Partner'}
            </Badge>
          </div>
          {!item.photo_media_id && (
            <p className="text-muted-foreground text-xs">
              Choose or upload {labels.portrait}
            </p>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <FieldGroup className="gap-4">
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            <TextField
              label={labels.role}
              list={listId}
              required
              value={item.role_label}
              error={errors[fieldKey(index, 'role_label')]}
              inputRef={(node) =>
                registerInput(fieldKey(index, 'role_label'), node)
              }
              onChange={(role_label) => onUpdate({ role_label })}
            />
            <TextField
              label={labels.nickname}
              required
              value={item.nickname}
              error={errors[fieldKey(index, 'nickname')]}
              inputRef={(node) =>
                registerInput(fieldKey(index, 'nickname'), node)
              }
              onChange={(nickname) => onUpdate({ nickname })}
            />
          </FieldGroup>
          <TextField
            label={labels.fullName}
            required
            value={item.full_name}
            error={errors[fieldKey(index, 'full_name')]}
            inputRef={(node) =>
              registerInput(fieldKey(index, 'full_name'), node)
            }
            onChange={(full_name) => onUpdate({ full_name })}
          />
          <FieldGroup className="grid items-end gap-4 sm:grid-cols-2">
            <TextField
              label={labels.socialHandle}
              value={item.social_handle}
              onChange={(social_handle) => onUpdate({ social_handle })}
            />
            <TextField
              label={labels.parentAttribution}
              value={item.parent_attribution}
              onChange={(parent_attribution) =>
                onUpdate({ parent_attribution })
              }
            />
          </FieldGroup>
        </FieldGroup>
      </CardContent>
    </Card>
  );
}

function PartnersForm({
  initial,
  media,
}: {
  initial: Partner[];
  media: Media;
}) {
  const listId = useId();
  const [saved, setSaved] = useMediaDraft(
    () => initial.map((item, i) => ({ ...item, draftId: listId + '-' + i })),
    prunePortraits,
  );
  const [rows, setRows] = useMediaDraft(saved, prunePortraits);
  const [errors, setErrors] = useState<ErrorMap>({});
  const [status, setStatus] = useState<{ kind: 'ok' | 'error'; text: string }>({
    kind: 'ok',
    text: '',
  });
  const [pending, start] = useTransition();
  const refs = useRef<Record<string, HTMLElement | null>>({});

  const labels = derivePartnerLabels(rows);
  const dirty = rows.some((row, index) => !samePartner(row, saved[index]));

  function registerInput(key: string, node: HTMLElement | null) {
    refs.current[key] = node;
  }

  function updatePartner(index: number, fields: Partial<Partner>) {
    setRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...fields } : row)),
    );
    setErrors((prev) => {
      const next = { ...prev };
      for (const [field] of REQUIRED_FIELDS) {
        if (field in fields && fields[field]?.trim()) {
          delete next[fieldKey(index, field)];
        }
      }
      return next;
    });
  }

  function handleSwap() {
    const swapped = [rows[1], rows[0]];
    setRows(swapped);
    if (Object.keys(errors).length) {
      setErrors(validatePartners(swapped, derivePartnerLabels(swapped)));
    }
    setStatus({ kind: 'ok', text: '' });
  }

  function handleCancel() {
    setRows(saved);
    setErrors({});
    setStatus({ kind: 'ok', text: '' });
  }

  function handleSubmit() {
    const nextErrors = validatePartners(rows, labels);
    const firstInvalid = Object.keys(nextErrors)[0];
    if (firstInvalid) {
      setErrors(nextErrors);
      setStatus({ kind: 'ok', text: '' });
      refs.current[firstInvalid]?.focus();
      return;
    }
    setErrors({});
    start(async () => {
      setStatus({ kind: 'ok', text: '' });
      try {
        const partners = partnersSchema.element.strip().array().parse(rows);
        const message = await saveContent(media.weddingId, { partners });
        if (message) {
          setStatus({ kind: 'error', text: message });
          return;
        }
        setSaved(rows);
        setStatus({ kind: 'ok', text: 'Couple saved' });
      } catch {
        setStatus({
          kind: 'error',
          text: 'Something went wrong. Refresh to check your changes.',
        });
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground text-sm">
        Fields marked with{' '}
        <span aria-hidden="true" className="text-destructive">
          *
        </span>{' '}
        are required.
      </p>
      <datalist id={listId}>
        {ROLE_SUGGESTIONS.map((role) => (
          <option key={role} value={role} />
        ))}
      </datalist>
      <div className="grid gap-6 lg:grid-cols-2">
        {rows.map((item, index) => (
          <PartnerCard
            key={item.draftId}
            index={index}
            item={item}
            labels={labels[index]}
            listId={listId}
            media={media}
            errors={errors}
            registerInput={registerInput}
            onUpdate={(fields) => updatePartner(index, fields)}
          />
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={handleSwap}>
          <ArrowLeftRight data-icon="inline-start" />
          Swap order
        </Button>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={pending || !dirty}
            onClick={handleCancel}>
            Cancel
          </Button>
          <Button type="button" disabled={pending} onClick={handleSubmit}>
            <Save data-icon="inline-start" />
            {pending ? 'Saving…' : 'Save Couple'}
          </Button>
        </div>
      </div>
      {status.kind === 'error' && status.text ? (
        <span role="alert" className="text-destructive text-sm">
          {status.text}
        </span>
      ) : (
        <span role="status" className="text-sm">
          {status.text}
        </span>
      )}
    </div>
  );
}

export function PartnersSection({
  partners: raw,
  media,
}: {
  partners: Tables<'weddings'>['partners'];
  media: Media;
}) {
  const emptyCouple =
    Array.isArray(raw) && raw.length === 0
      ? [
          { full_name: '', nickname: '', role_label: 'Partner' },
          { full_name: '', nickname: '', role_label: 'Partner' },
        ]
      : null;
  const result = emptyCouple
    ? ({ success: true, data: emptyCouple } as const)
    : partnersSchema.safeParse(raw);

  return result.success ? (
    <PartnersForm initial={result.data} media={media} />
  ) : (
    <p role="alert">
      Could not load this section. Your existing data is unchanged.
    </p>
  );
}
