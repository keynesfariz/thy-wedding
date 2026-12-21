'use client';
import { Button } from '@ui-sdk/react/button';
import { useState, useLayoutEffect, type ReactNode } from 'react';

export function PreviewInteractions({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('');
  useLayoutEffect(() => () => setMessage(''), []);
  return (
    <div
      onSubmitCapture={(event) => {
        event.preventDefault();
        event.stopPropagation();
        setMessage('Preview only. Your response was not sent.');
      }}>
      {children}
      {message && (
        <Button className="tw-preview-feedback" onClick={() => setMessage('')}>
          <span role="status">{message}</span> ×
        </Button>
      )}
    </div>
  );
}
