// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import { expectNamedControls, verifyAgentControls } from './agent-controls';

const { mockSaveFaqItem, mockDeleteFaqItem, mockReorderFaqItems } = vi.hoisted(
  () => ({
    mockSaveFaqItem: vi.fn(),
    mockDeleteFaqItem: vi.fn(),
    mockReorderFaqItems: vi.fn(),
  }),
);

vi.mock('@/lib/content/faq-actions', () => ({
  saveFaqItem: mockSaveFaqItem,
  deleteFaqItem: mockDeleteFaqItem,
  reorderFaqItems: mockReorderFaqItems,
}));

import { FAQ, type FaqItem, type FaqOccasion } from '@/components/content/faqs';

afterEach(cleanup);

HTMLElement.prototype.showPopover = function () {};
HTMLElement.prototype.hidePopover = function () {};
Element.prototype.getAnimations = () => [];
Element.prototype.scrollIntoView = function () {};
Element.prototype.checkVisibility = () => true;
Element.prototype.getClientRects = () => [] as unknown as DOMRectList;
document.elementFromPoint = () => null;
document.elementsFromPoint = () => [];
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
document.head.append(
  Object.assign(document.createElement('style'), {
    textContent: '[popover] { display: block !important }',
  }),
);

const weddingId = '11111111-1111-4111-8111-111111111111';
const publicOccasion: FaqOccasion = {
  id: '22222222-2222-4222-8222-222222222221',
  title: 'Morning Ceremony',
  visibility: 'public',
};
const inviteOnlyOccasion: FaqOccasion = {
  id: '22222222-2222-4222-8222-222222222222',
  title: 'Evening Reception',
  visibility: 'invite_only',
};
const occasions: FaqOccasion[] = [publicOccasion, inviteOnlyOccasion];

const initialQuestions: FaqItem[] = [
  {
    id: '33333333-3333-4333-8333-333333333331',
    question: 'Is parking available?',
    answer: 'Valet parking is free.',
    category: 'Logistics',
    occasion_id: null,
    sort_order: 0,
    updated_at: '2026-12-28T07:00:00.000Z',
  },
  {
    id: '33333333-3333-4333-8333-333333333332',
    question: 'What is the reception dress code?',
    answer: 'Black tie optional.',
    category: 'Attire',
    occasion_id: inviteOnlyOccasion.id,
    sort_order: 1,
    updated_at: '2026-12-28T07:05:00.000Z',
  },
];

beforeEach(() => {
  vi.clearAllMocks();
});

describe('FAQ authoring UI', () => {
  it('renders compact summary rows with category and clear audience badges, and no bulk save button', () => {
    render(
      <FAQ
        weddingId={weddingId}
        questions={initialQuestions}
        occasions={occasions}
      />,
    );

    expect(screen.getByText('Is parking available?')).toBeTruthy();
    expect(screen.getByText('Logistics')).toBeTruthy();
    expect(screen.getByText('All guests')).toBeTruthy();

    expect(screen.getByText('What is the reception dress code?')).toBeTruthy();
    expect(screen.getByText('Attire')).toBeTruthy();
    expect(screen.getByText('Evening Reception · Invite-only')).toBeTruthy();

    expect(screen.queryByRole('button', { name: 'Save FAQ' })).toBeNull();
  });

  it('indexes topics alphabetically, filters answers and prefills a topic for additions', async () => {
    render(
      <FAQ
        weddingId={weddingId}
        questions={initialQuestions}
        occasions={occasions}
      />,
    );
    expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual([
      'Attire',
      'Logistics',
    ]);
    const agent = createAgent();
    await verifyAgentControls(agent, [['Filter questions', 'VALET']]);
    expect(screen.queryByText('Attire')).toBeNull();
    await verifyAgentControls(agent, [['Add to Logistics']]);
    expect(screen.getByLabelText('Category')).toHaveProperty(
      'value',
      'Logistics',
    );
  });

  it('keeps a named General topic separate from uncategorized questions when adding or moving', async () => {
    const parking = { ...initialQuestions[0], category: null };
    const general = { ...initialQuestions[1], category: 'General' };
    mockSaveFaqItem.mockResolvedValueOnce({
      ok: true,
      item: { ...parking, category: 'General' },
    });
    mockReorderFaqItems.mockResolvedValueOnce({ ok: true });
    render(
      <FAQ
        weddingId={weddingId}
        questions={[parking, general]}
        occasions={occasions}
      />,
    );
    expect(
      screen.getByRole('list', { name: 'General' }).textContent,
    ).not.toContain(parking.question);
    fireEvent.click(screen.getByRole('button', { name: 'Add to General' }));
    expect(screen.getByLabelText('Category')).toHaveProperty(
      'value',
      'General',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    const handle = () =>
      screen.getByRole('button', { name: 'Reorder Is parking available?' });
    handle().focus();
    for (const key of [' ', 'ArrowLeft', 'End', ' '])
      fireEvent.keyDown(handle(), { key });
    await waitFor(() =>
      expect(mockSaveFaqItem).toHaveBeenCalledWith(
        weddingId,
        expect.objectContaining({ category: 'General' }),
      ),
    );
  });

  it('validates required fields, focuses first invalid field, saves one item, closes sheet, and focuses saved row', async () => {
    const created: FaqItem = {
      id: '33333333-3333-4333-8333-333333333339',
      question: 'Are children welcome?',
      answer: 'Yes, for the ceremony.',
      category: 'Guests',
      occasion_id: publicOccasion.id,
      sort_order: 2,
      updated_at: '2026-12-28T08:00:00.000Z',
    };
    mockSaveFaqItem.mockResolvedValue({ ok: true, item: created });

    render(
      <FAQ
        weddingId={weddingId}
        questions={initialQuestions}
        occasions={occasions}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Add question' }));
    expect(screen.getByRole('heading', { name: 'Add question' })).toBeTruthy();

    // Submit empty -> focuses Question field and shows inline errors
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(mockSaveFaqItem).not.toHaveBeenCalled();
    expect(screen.getByText('Enter a question.')).toBeTruthy();
    expect(screen.getByText('Enter an answer.')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText(/Question/));

    // Fill fields and save
    fireEvent.change(screen.getByLabelText(/Question/), {
      target: { value: 'Are children welcome?' },
    });
    fireEvent.change(screen.getByLabelText(/Answer/), {
      target: { value: 'Yes, for the ceremony.' },
    });
    fireEvent.change(screen.getByLabelText(/Category/), {
      target: { value: 'Guests' },
    });
    fireEvent.change(screen.getByLabelText(/Audience/), {
      target: { value: publicOccasion.id },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(mockSaveFaqItem).toHaveBeenCalledTimes(1);
    });
    expect(mockSaveFaqItem).toHaveBeenCalledWith(weddingId, {
      question: 'Are children welcome?',
      answer: 'Yes, for the ceremony.',
      category: 'Guests',
      occasion_id: publicOccasion.id,
      expectedUpdatedAt: null,
    });

    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: 'Add question' }),
      ).toBeNull();
    });
    expect(screen.getByText('Are children welcome?')).toBeTruthy();
    expect(screen.getByText('Morning Ceremony · Public')).toBeTruthy();
    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Edit Are children welcome?' }),
      );
    });
  });

  it('undoes and redoes an edit with the latest saved version, retaining history on failure', async () => {
    const original = initialQuestions[0]!;
    const updated = {
      ...original,
      answer: 'Metered parking',
      updated_at: 'v2',
    };
    mockSaveFaqItem
      .mockResolvedValueOnce({ ok: true, item: updated })
      .mockResolvedValueOnce({ ok: false, message: 'Could not undo.' })
      .mockResolvedValueOnce({
        ok: true,
        item: { ...original, updated_at: 'v3' },
      })
      .mockResolvedValueOnce({
        ok: true,
        item: { ...updated, updated_at: 'v4' },
      });
    render(
      <FAQ
        weddingId={weddingId}
        questions={initialQuestions}
        occasions={occasions}
      />,
    );
    const click = (name: string) =>
      fireEvent.click(screen.getByRole('button', { name }));
    click('Edit Is parking available?');
    fireEvent.change(screen.getByLabelText('Answer'), {
      target: { value: updated.answer },
    });
    click('Save changes');
    await screen.findByText(updated.answer);
    click('Undo');
    await screen.findByText('Could not undo.');
    expect(screen.getByText(updated.answer)).toBeTruthy();
    click('Undo');
    await screen.findByText(original.answer);
    click('Redo');
    await screen.findByText(updated.answer);
    expect(mockSaveFaqItem).toHaveBeenLastCalledWith(
      weddingId,
      expect.objectContaining({
        expectedUpdatedAt: 'v3',
        answer: updated.answer,
      }),
    );
  });
  it('prevents duplicate submissions while a save is in flight', async () => {
    const deferred = Promise.withResolvers<{
      ok: true;
      item: FaqItem;
    }>();
    mockSaveFaqItem.mockReturnValue(deferred.promise);

    render(
      <FAQ
        weddingId={weddingId}
        questions={initialQuestions}
        occasions={occasions}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Edit Is parking available?' }),
    );
    fireEvent.change(screen.getByLabelText(/Answer/), {
      target: { value: 'Updated valet info.' },
    });

    const saveBtn = screen.getByRole('button', { name: 'Save changes' });
    fireEvent.click(saveBtn);
    fireEvent.click(saveBtn);

    expect(mockSaveFaqItem).toHaveBeenCalledTimes(1);

    await act(async () => {
      deferred.resolve({
        ok: true,
        item: {
          ...initialQuestions[0],
          answer: 'Updated valet info.',
          updated_at: '2026-12-28T08:10:00.000Z',
        },
      });
    });

    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: 'Edit question' }),
      ).toBeNull();
    });
  });

  it('retains draft and displays actionable error when save hits a stale conflict', async () => {
    mockSaveFaqItem.mockResolvedValue({
      ok: false,
      code: 'conflict',
      message:
        'This FAQ was changed or deleted by someone else. Your draft is preserved — refresh to review the latest list before saving again.',
    });

    render(
      <FAQ
        weddingId={weddingId}
        questions={initialQuestions}
        occasions={occasions}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Edit Is parking available?' }),
    );
    fireEvent.change(screen.getByLabelText(/Answer/), {
      target: { value: 'My unsaved answer draft.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(
        screen.getByText(/This FAQ was changed or deleted by someone else/),
      ).toBeTruthy();
    });
    expect(screen.getByRole('heading', { name: 'Edit question' })).toBeTruthy();
    expect((screen.getByLabelText(/Answer/) as HTMLTextAreaElement).value).toBe(
      'My unsaved answer draft.',
    );
  });

  it('confirms before discarding dirty draft and restores trigger focus on cancel', async () => {
    render(
      <FAQ
        weddingId={weddingId}
        questions={initialQuestions}
        occasions={occasions}
      />,
    );

    const editTrigger = screen.getByRole('button', {
      name: 'Edit Is parking available?',
    });
    fireEvent.click(editTrigger);
    fireEvent.change(screen.getByLabelText(/Question/), {
      target: { value: 'Modified question?' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(
      screen.getByRole('heading', { name: 'Discard unsaved changes?' }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect((screen.getByLabelText(/Question/) as HTMLInputElement).value).toBe(
      'Modified question?',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));

    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: 'Edit question' }),
      ).toBeNull();
    });
    expect(screen.getByText('Is parking available?')).toBeTruthy();
    await waitFor(() => {
      expect(document.activeElement).toBe(editTrigger);
    });
  });

  it('confirms destructive deletion and removes only the confirmed FAQ', async () => {
    mockDeleteFaqItem.mockResolvedValue({ ok: true });

    render(
      <FAQ
        weddingId={weddingId}
        questions={initialQuestions}
        occasions={occasions}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Delete Is parking available?' }),
    );
    expect(
      screen.getByRole('heading', { name: 'Delete question?' }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Delete question' }));

    await waitFor(() => {
      expect(mockDeleteFaqItem).toHaveBeenCalledWith(weddingId, {
        id: initialQuestions[0].id,
        expectedUpdatedAt: initialQuestions[0].updated_at,
      });
    });
    await waitFor(() => {
      expect(screen.queryByText('Is parking available?')).toBeNull();
    });
    expect(screen.getByText('What is the reception dress code?')).toBeTruthy();
  });
});

describe('FAQ reordering and recovery', () => {
  it('persists reorder via reorderFaqItems and restores previous order on failure', async () => {
    mockReorderFaqItems.mockResolvedValue({
      ok: false,
      code: 'error',
      message: 'Unable to save FAQ order. Previous order restored.',
    });

    render(
      <FAQ
        weddingId={weddingId}
        questions={initialQuestions.map((item) => ({
          ...item,
          category: 'Logistics',
        }))}
        occasions={occasions}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Move What is the reception dress code? up',
      }),
    );

    await waitFor(() => {
      expect(mockReorderFaqItems).toHaveBeenCalledWith(weddingId, [
        initialQuestions[1].id,
        initialQuestions[0].id,
      ]);
    });
    await waitFor(() => {
      expect(
        screen.getByText('Unable to save FAQ order. Previous order restored.'),
      ).toBeTruthy();
    });
    const listItems = screen.getAllByRole('listitem');
    expect(listItems[0].textContent).toContain('Is parking available?');
  });

  it('blocks edits and history until refresh when a restored question cannot be rolled back', async () => {
    const parking = initialQuestions[0];
    mockDeleteFaqItem
      .mockResolvedValueOnce({ ok: true })
      .mockResolvedValueOnce({
        ok: false,
        code: 'conflict',
        message: 'Changed elsewhere.',
      });
    mockSaveFaqItem.mockResolvedValueOnce({
      ok: true,
      item: { ...parking, updated_at: 'v2' },
    });
    mockReorderFaqItems.mockResolvedValueOnce({
      ok: false,
      code: 'conflict',
      message: 'Order changed.',
    });
    render(
      <FAQ
        weddingId={weddingId}
        questions={initialQuestions}
        occasions={occasions}
      />,
    );
    const button = (name: string) => screen.getByRole('button', { name });
    fireEvent.click(button('Delete Is parking available?'));
    fireEvent.click(button('Delete question'));
    await screen.findByText('FAQ deleted.');
    fireEvent.click(button('Undo'));
    await screen.findByText('Changed elsewhere.');
    expect(button('Add question')).toHaveProperty('disabled', true);
    expect(button('Undo').getAttribute('aria-disabled')).toBe('true');
    expect(button('Edit What is the reception dress code?')).toHaveProperty(
      'disabled',
      true,
    );
    expect(button('Refresh FAQ')).toBeTruthy();
  });

  it('restores a deleted question in place, then allows redo with its new revision', async () => {
    const parking = initialQuestions[0]!;
    mockDeleteFaqItem.mockResolvedValue({ ok: true });
    mockSaveFaqItem.mockResolvedValue({
      ok: true,
      item: { ...parking, updated_at: 'v2', sort_order: 2 },
    });
    mockReorderFaqItems.mockResolvedValue({ ok: true });
    render(
      <FAQ
        weddingId={weddingId}
        questions={initialQuestions}
        occasions={occasions}
      />,
    );
    const click = (name: string) =>
      fireEvent.click(screen.getByRole('button', { name }));
    click('Delete Is parking available?');
    click('Delete question');
    await waitFor(() =>
      expect(screen.queryByText(parking.question)).toBeNull(),
    );
    click('Undo');
    await screen.findByText(parking.question);
    expect(mockSaveFaqItem).toHaveBeenCalledWith(
      weddingId,
      expect.objectContaining({ id: parking.id, expectedUpdatedAt: null }),
    );
    expect(mockReorderFaqItems).toHaveBeenCalledWith(weddingId, [
      parking.id,
      initialQuestions[1]!.id,
    ]);
    click('Redo');
    await waitFor(() =>
      expect(screen.queryByText(parking.question)).toBeNull(),
    );
    expect(mockDeleteFaqItem).toHaveBeenLastCalledWith(weddingId, {
      id: parking.id,
      expectedUpdatedAt: 'v2',
    });
  });

  it.each([
    'Order changed.',
    'Unable to confirm the new order. Refresh to check your FAQ.',
  ])(
    'moves across topics by keyboard and restores the category on order failure: %s',
    async (message) => {
      const parking = initialQuestions[0]!;
      mockSaveFaqItem
        .mockResolvedValueOnce({
          ok: true,
          item: { ...parking, category: 'Attire', updated_at: 'v2' },
        })
        .mockResolvedValueOnce({
          ok: true,
          item: { ...parking, updated_at: 'v3' },
        });
      if (message === 'Order changed.')
        mockReorderFaqItems.mockResolvedValueOnce({ ok: false, message });
      else
        mockReorderFaqItems.mockRejectedValueOnce(new Error('Network failure'));
      render(
        <FAQ
          weddingId={weddingId}
          questions={initialQuestions}
          occasions={occasions}
        />,
      );
      const handle = () =>
        screen.getByRole('button', { name: 'Reorder Is parking available?' });
      handle().focus();
      for (const key of [' ', 'ArrowLeft', 'End', ' '])
        fireEvent.keyDown(handle(), { key });
      await screen.findByText(message);
      if (message.includes('Unable to confirm')) {
        expect(
          screen.getByRole('button', { name: 'Refresh FAQ' }),
        ).toBeTruthy();
        expect(
          screen.getByRole('button', { name: 'Add question' }),
        ).toHaveProperty('disabled', true);
      }
      expect(mockSaveFaqItem).toHaveBeenNthCalledWith(
        1,
        weddingId,
        expect.objectContaining({
          category: 'Attire',
          expectedUpdatedAt: parking.updated_at,
        }),
      );
      expect(mockSaveFaqItem).toHaveBeenNthCalledWith(
        2,
        weddingId,
        expect.objectContaining({
          category: 'Logistics',
          expectedUpdatedAt: 'v2',
        }),
      );
      expect(
        screen.getByRole('list', { name: 'Logistics' }).textContent,
      ).toContain(parking.question);
    },
  );

  it('exposes named controls for agent interaction', async () => {
    render(
      <FAQ
        weddingId={weddingId}
        questions={initialQuestions}
        occasions={occasions}
      />,
    );

    const agent = createAgent();
    expectNamedControls(agent);
    await verifyAgentControls(agent, [['Add question']]);
    expect(screen.getByRole('heading', { name: 'Add question' })).toBeTruthy();
  });
});
