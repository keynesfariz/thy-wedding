'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/toast';
import {
  defaultWhatsappTemplate,
  interpolateWhatsappTemplate,
} from '@/lib/guests/links';
import { saveWhatsappTemplateAction } from './actions';

interface WhatsappTemplateCardProps {
  weddingId: string;
  locale: string;
  coupleName: string;
  sampleLink: string;
  template: string;
  onTemplateChange: (value: string) => void;
}

export function WhatsappTemplateCard({
  weddingId,
  locale,
  coupleName,
  sampleLink,
  template,
  onTemplateChange,
}: WhatsappTemplateCardProps) {
  const [savedValue, setSavedValue] = useState(template);
  const [pending, startTransition] = useTransition();

  const preview = interpolateWhatsappTemplate(
    template,
    { guestName: 'Budi Santoso', coupleName, link: sampleLink },
    locale,
  );

  function handleSave() {
    startTransition(async () => {
      const result = await saveWhatsappTemplateAction(weddingId, template);
      if (result.error) {
        toast({ type: 'error', title: result.error });
        return;
      }
      setSavedValue(template);
      toast({ type: 'success', title: 'WhatsApp template saved' });
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>WhatsApp Message Template</CardTitle>
        <CardDescription>
          Personalize the message used when sending invitations via WhatsApp.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="whatsapp-template-input">Template</FieldLabel>
            <Textarea
              id="whatsapp-template-input"
              rows={3}
              maxLength={2000}
              value={template}
              placeholder={defaultWhatsappTemplate(locale)}
              onChange={(event) => onTemplateChange(event.target.value)}
            />
            <FieldDescription>
              Placeholders: <code>{'{guest_name}'}</code>,{' '}
              <code>{'{couple_name}'}</code>, <code>{'{link}'}</code>
            </FieldDescription>
          </Field>
        </FieldGroup>
        <div className="bg-muted/50 flex flex-col gap-1 border p-3 text-sm">
          <span className="text-muted-foreground text-xs font-medium uppercase">
            Live Preview
          </span>
          <p className="wrap-break-word whitespace-pre-wrap">{preview}</p>
        </div>
      </CardContent>
      <CardFooter className="justify-between gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onTemplateChange(defaultWhatsappTemplate(locale))}>
          Reset to default
        </Button>
        <Button
          type="button"
          disabled={pending || template === savedValue}
          onClick={handleSave}>
          {pending ? 'Saving…' : 'Save template'}
        </Button>
      </CardFooter>
    </Card>
  );
}
