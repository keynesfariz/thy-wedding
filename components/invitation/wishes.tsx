'use client';

import './wishes.css';
import { Button } from '@ui-sdk/react/button';
import { Input } from '@ui-sdk/react/input';
import { Textarea } from '@ui-sdk/react/textarea';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { GuestPersonalizationContext, Wish } from '@/lib/invitation/model';
import { wishesCopy } from './wishes-copy';

interface WishesSectionProps {
  slug: string;
  locale: 'en' | 'id';
  wishesTokenOnly: boolean;
  guest: GuestPersonalizationContext | null;
  initialWishes: Wish[];
  initialNextCursor: string | null;
}

interface FeedbackState {
  tone: 'success' | 'pending' | 'error';
  message: string;
}

type SubmitWishResult =
  | { ok: true; status: 'approved' | 'pending'; message: string; wish?: Wish }
  | { ok: false; message: string };

const AUTHOR_MAX = 80;
const MESSAGE_MAX = 500;

function extractInviteToken(query: string | undefined): string {
  if (!query) return '';
  return new URLSearchParams(query).get('invite') ?? '';
}

function formatWishDate(iso: string, locale: 'en' | 'id'): string {
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return '';
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
  }).format(new Date(parsed));
}

async function submitGuestWish(
  payload: {
    slug: string;
    locale: 'en' | 'id';
    authorName: string;
    message: string;
    rsvpToken?: string;
    website: string;
    clientMountedAtMs: number;
  },
  fallbackError: string,
): Promise<SubmitWishResult> {
  try {
    const response = await fetch('/api/guest/wishes', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = (await response.json().catch(() => null)) as {
      ok?: boolean;
      status?: 'approved' | 'pending';
      message?: string;
      wish?: Wish;
      error?: { message?: string };
    } | null;

    if (!response.ok || !body?.ok || !body.status) {
      return {
        ok: false,
        message: body?.error?.message ?? fallbackError,
      };
    }

    return {
      ok: true,
      status: body.status,
      message: body.message ?? '',
      wish: body.wish,
    };
  } catch {
    return { ok: false, message: fallbackError };
  }
}

async function fetchNextWishesPage(
  slug: string,
  cursor: string,
): Promise<{ items: Wish[]; nextCursor: string | null } | null> {
  try {
    const params = new URLSearchParams({ slug, cursor });
    const response = await fetch(`/api/guest/wishes?${params.toString()}`);
    if (!response.ok) return null;
    return (await response.json()) as {
      items: Wish[];
      nextCursor: string | null;
    };
  } catch {
    return null;
  }
}

function mergeUniqueWishes(existing: Wish[], incoming: Wish[]): Wish[] {
  const seen = new Set(existing.map((item) => item.id));
  return [...existing, ...incoming.filter((item) => !seen.has(item.id))];
}

function WishCard({ wish, locale }: { wish: Wish; locale: 'en' | 'id' }) {
  const text = wishesCopy[locale];
  const dateLabel = formatWishDate(wish.created_at, locale);

  return (
    <article className="tw-wish-card">
      <div className="tw-wish-header">
        <div className="tw-wish-author-group">
          <h3 className="tw-wish-author">{wish.author_name}</h3>
          {wish.is_attending && (
            <span className="tw-wish-badge">{text.attendingBadge}</span>
          )}
        </div>
        {dateLabel && (
          <time className="tw-wish-date" dateTime={wish.created_at}>
            {dateLabel}
          </time>
        )}
      </div>
      <p className="tw-wish-message">{wish.message}</p>
      {wish.couple_reply && (
        <blockquote className="tw-wish-reply">
          <strong className="tw-wish-reply-label">{text.coupleReply}</strong>
          <p>{wish.couple_reply}</p>
        </blockquote>
      )}
    </article>
  );
}

function WishesList({
  wishes,
  locale,
  nextCursor,
  loadingMore,
  loadError,
  onLoadMore,
}: {
  wishes: Wish[];
  locale: 'en' | 'id';
  nextCursor: string | null;
  loadingMore: boolean;
  loadError: string | null;
  onLoadMore: () => void;
}) {
  const text = wishesCopy[locale];

  return (
    <>
      {wishes.length === 0 ? (
        <p className="tw-wishes-empty">{text.empty}</p>
      ) : (
        <div className="tw-wishes-list">
          {wishes.map((wish) => (
            <WishCard key={wish.id} wish={wish} locale={locale} />
          ))}
        </div>
      )}

      {(nextCursor || loadError) && (
        <div className="tw-wishes-more-wrap">
          {loadError && (
            <p className="tw-wishes-feedback" role="alert">
              {loadError}
            </p>
          )}
          {nextCursor && (
            <Button
              type="button"
              className="tw-btn-secondary tw-wishes-more-btn"
              disabled={loadingMore}
              onClick={onLoadMore}>
              {loadingMore ? text.loadingMore : text.loadMore}
            </Button>
          )}
        </div>
      )}
    </>
  );
}

function toComposerFeedback(result: SubmitWishResult): FeedbackState {
  if (!result.ok) {
    return { tone: 'error', message: result.message };
  }
  return {
    tone: result.status === 'approved' ? 'success' : 'pending',
    message: result.message,
  };
}

function WishAuthorField({
  inputId,
  locale,
  isVerifiedGuest,
  value,
  onChange,
}: {
  inputId: string;
  locale: 'en' | 'id';
  isVerifiedGuest: boolean;
  value: string;
  onChange: (next: string) => void;
}) {
  const text = wishesCopy[locale];
  return (
    <div className="tw-field">
      <label className="tw-field-label" htmlFor={inputId}>
        {text.authorLabel}
      </label>
      <Input
        id={inputId}
        name="authorName"
        type="text"
        maxLength={AUTHOR_MAX}
        required
        readOnly={isVerifiedGuest}
        className={
          isVerifiedGuest ? 'tw-input tw-wishes-input-locked' : 'tw-input'
        }
        placeholder={text.authorPlaceholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {isVerifiedGuest && (
        <p className="tw-wishes-author-note">{text.verifiedAuthorNote}</p>
      )}
    </div>
  );
}

function WishComposerFooter({
  locale,
  feedback,
  submitting,
}: {
  locale: 'en' | 'id';
  feedback: FeedbackState | null;
  submitting: boolean;
}) {
  const text = wishesCopy[locale];
  return (
    <>
      {feedback && (
        <p
          className="tw-wishes-feedback"
          role={feedback.tone === 'error' ? 'alert' : 'status'}>
          {feedback.message}
        </p>
      )}
      <Button
        type="submit"
        className="tw-btn-primary tw-submit-btn"
        disabled={submitting}>
        {submitting ? text.submitting : text.submit}
      </Button>
    </>
  );
}

interface ComposerProps {
  slug: string;
  locale: 'en' | 'id';
  isVerifiedGuest: boolean;
  rsvpToken: string;
  initialAuthorName: string;
  onApprovedWish: (wish: Wish) => void;
}

function WishComposer({
  slug,
  locale,
  isVerifiedGuest,
  rsvpToken,
  initialAuthorName,
  onApprovedWish,
}: ComposerProps) {
  const text = wishesCopy[locale];
  const baseId = useId();
  const [draft, setDraft] = useState({
    authorName: initialAuthorName,
    message: '',
    website: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const mountedAtRef = useRef<number>(0);

  useEffect(() => {
    mountedAtRef.current = Date.now();
  }, []);

  const displayedAuthor = isVerifiedGuest
    ? initialAuthorName
    : draft.authorName;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setFeedback(null);

    const result = await submitGuestWish(
      {
        slug,
        locale,
        authorName: displayedAuthor,
        message: draft.message,
        rsvpToken: rsvpToken || undefined,
        website: draft.website,
        clientMountedAtMs: mountedAtRef.current || Date.now(),
      },
      text.networkError,
    );

    setSubmitting(false);
    setFeedback(toComposerFeedback(result));
    if (result.ok) {
      if (result.wish) onApprovedWish(result.wish);
      setDraft((prev) => ({ ...prev, message: '' }));
    }
  }

  return (
    <form className="tw-wishes-form" onSubmit={handleSubmit} noValidate>
      <div className="tw-wishes-hp" aria-hidden="true">
        <label htmlFor={`${baseId}-hp`}>Website</label>
        <Input
          id={`${baseId}-hp`}
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={draft.website}
          onChange={(e) =>
            setDraft((prev) => ({ ...prev, website: e.target.value }))
          }
        />
      </div>

      <WishAuthorField
        inputId={`${baseId}-name`}
        locale={locale}
        isVerifiedGuest={isVerifiedGuest}
        value={displayedAuthor}
        onChange={(authorName) => setDraft((prev) => ({ ...prev, authorName }))}
      />

      <div className="tw-field">
        <div className="tw-wishes-field-head">
          <label className="tw-field-label" htmlFor={`${baseId}-message`}>
            {text.messageLabel}
          </label>
          <span className="tw-wishes-char-count">
            {Array.from(draft.message).length} / {MESSAGE_MAX}
          </span>
        </div>
        <Textarea
          id={`${baseId}-message`}
          name="message"
          rows={3}
          maxLength={MESSAGE_MAX}
          required
          className="tw-textarea"
          placeholder={text.messagePlaceholder}
          value={draft.message}
          onChange={(e) =>
            setDraft((prev) => ({ ...prev, message: e.target.value }))
          }
        />
      </div>

      <WishComposerFooter
        locale={locale}
        feedback={feedback}
        submitting={submitting}
      />
    </form>
  );
}

export function WishesSection({
  slug,
  locale,
  wishesTokenOnly,
  guest,
  initialWishes,
  initialNextCursor,
}: WishesSectionProps) {
  const text = wishesCopy[locale];
  const isVerifiedGuest = Boolean(guest?.rsvps);
  const rsvpToken = isVerifiedGuest ? extractInviteToken(guest?.query) : '';
  const initialAuthorName = guest?.name ?? '';

  const [wishes, setWishes] = useState<Wish[]>(initialWishes);
  const [nextCursor, setNextCursor] = useState<string | null>(
    initialNextCursor,
  );
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  function handleApprovedWish(wish: Wish) {
    setWishes((prev) => [wish, ...prev.filter((item) => item.id !== wish.id)]);
  }

  async function handleLoadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setLoadError(null);
    const data = await fetchNextWishesPage(slug, nextCursor);
    setLoadingMore(false);
    if (!data) {
      setLoadError(text.loadMoreError);
      return;
    }
    setWishes((prev) => mergeUniqueWishes(prev, data.items));
    setNextCursor(data.nextCursor);
  }

  return (
    <div className="tw-wishes-wrap">
      {wishesTokenOnly && !isVerifiedGuest ? (
        <p className="tw-wishes-token-notice" role="status">
          {text.tokenOnlyNotice}
        </p>
      ) : (
        <WishComposer
          slug={slug}
          locale={locale}
          isVerifiedGuest={isVerifiedGuest}
          rsvpToken={rsvpToken}
          initialAuthorName={initialAuthorName}
          onApprovedWish={handleApprovedWish}
        />
      )}

      <WishesList
        wishes={wishes}
        locale={locale}
        nextCursor={nextCursor}
        loadingMore={loadingMore}
        loadError={loadError}
        onLoadMore={handleLoadMore}
      />
    </div>
  );
}
