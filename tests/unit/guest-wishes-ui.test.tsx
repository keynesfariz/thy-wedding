// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WishesSection } from '@/components/invitation/wishes';
import type { Wish } from '@/lib/invitation/model';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const sampleWish: Wish = {
  id: '00000000-0000-4000-8000-000000000001',
  author_name: 'Siti Rahma',
  message: 'Semoga langgeng selalu!',
  couple_reply: 'Terima kasih banyak Siti!',
  couple_replied_at: '2026-12-21T09:00:00.000Z',
  created_at: '2026-12-21T08:00:00.000Z',
  is_attending: true,
};

describe('Home WishesSection UI', () => {
  it('locks author name for verified RSVP token holders, renders generic Attending badge and couple reply, and loads more via GET /api/guest/wishes', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          items: [
            {
              id: '00000000-0000-4000-8000-000000000002',
              author_name: 'Budi',
              message: 'Happy wedding!',
              couple_reply: null,
              couple_replied_at: null,
              created_at: '2026-12-20T08:00:00.000Z',
              is_attending: false,
            },
          ],
          nextCursor: null,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    render(
      <WishesSection
        slug="nadia-bima"
        locale="en"
        wishesTokenOnly={true}
        guest={{
          name: 'Siti Rahma',
          invalid: false,
          query: '?invite=AbCdEf123456',
          rsvps: [
            {
              occasion_id: 'occ-1',
              status: 'attending',
              attending_pax: 2,
              max_pax: 2,
            },
          ],
        }}
        initialWishes={[sampleWish]}
        initialNextCursor="cursor-page-2"
      />,
    );

    const nameInput = screen.getByLabelText('Your name') as HTMLInputElement;
    expect(nameInput.readOnly).toBe(true);
    expect(nameInput.value).toBe('Siti Rahma');
    expect(screen.getByText('Attending')).toBeTruthy();
    expect(screen.getByText('Terima kasih banyak Siti!')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Load more wishes' }));

    await waitFor(() => {
      expect(screen.getByText('Happy wedding!')).toBeTruthy();
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/guest/wishes?slug=nadia-bima&cursor=cursor-page-2',
    );
    expect(
      screen.queryByRole('button', { name: 'Load more wishes' }),
    ).toBeNull();
  });

  it('shows token-required notice when wishesTokenOnly is true for tokenless visitors', () => {
    render(
      <WishesSection
        slug="nadia-bima"
        locale="en"
        wishesTokenOnly={true}
        guest={null}
        initialWishes={[]}
        initialNextCursor={null}
      />,
    );

    expect(
      screen.getByText(/only invited guests with a personal invitation link/i),
    ).toBeTruthy();
    expect(screen.queryByLabelText('Your wish')).toBeNull();
  });

  it('pre-fills ?to= author name, submits live wish, and prepends approved response', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          status: 'approved',
          message: 'Thank you! Your wish has been posted.',
          wish: {
            id: '00000000-0000-4000-8000-000000000009',
            author_name: 'Rina',
            message: 'Congrats both of you!',
            couple_reply: null,
            couple_replied_at: null,
            created_at: '2026-12-21T10:00:00.000Z',
            is_attending: false,
          },
        }),
        { status: 201, headers: { 'content-type': 'application/json' } },
      ),
    );

    render(
      <WishesSection
        slug="nadia-bima"
        locale="en"
        wishesTokenOnly={false}
        guest={{ name: 'Rina', invalid: false, query: '?to=Rina', rsvps: null }}
        initialWishes={[]}
        initialNextCursor={null}
      />,
    );

    const nameInput = screen.getByLabelText('Your name') as HTMLInputElement;
    expect(nameInput.readOnly).toBe(false);
    expect(nameInput.value).toBe('Rina');

    fireEvent.change(screen.getByLabelText('Your wish'), {
      target: { value: 'Congrats both of you!' },
    });
    expect(screen.getByText('21 / 500')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Send wish' }));

    await waitFor(() => {
      expect(screen.getByText('Congrats both of you!')).toBeTruthy();
      expect(
        screen.getByText('Thank you! Your wish has been posted.'),
      ).toBeTruthy();
    });
  });

  it('renders Indonesian localized moderation notices and pending feedback while preserving authored wish text', async () => {
    render(
      <WishesSection
        slug="nadia-bima"
        locale="id"
        wishesTokenOnly={true}
        guest={null}
        initialWishes={[sampleWish]}
        initialNextCursor={null}
      />,
    );

    expect(
      screen.getByText(
        /hanya tamu dengan tautan undangan pribadi yang dapat mengirim ucapan/i,
      ),
    ).toBeTruthy();
    expect(screen.getByText('Siti Rahma')).toBeTruthy();
    expect(screen.getByText('Semoga langgeng selalu!')).toBeTruthy();
    expect(screen.getByText('Dari kedua mempelai')).toBeTruthy();
    expect(screen.getByText('Terima kasih banyak Siti!')).toBeTruthy();
  });
});
