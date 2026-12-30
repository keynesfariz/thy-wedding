// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import { expectNamedControls } from './agent-controls';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

afterEach(cleanup);

describe('TabsList canonical variants (#173)', () => {
  it('renders variant="line" with flush bottom border, primary underline, horizontal scroll safety, and keyboard navigation', () => {
    render(
      <Tabs defaultValue="overview">
        <TabsList variant="line" aria-label="Workspace sections">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">Overview panel</TabsContent>
        <TabsContent value="details">Details panel</TabsContent>
        <TabsContent value="history">History panel</TabsContent>
      </Tabs>,
    );

    const tablist = screen.getByRole('tablist', { name: 'Workspace sections' });
    expect(tablist.getAttribute('data-variant')).toBe('line');
    expect(tablist.className).toContain('border-b');
    expect(tablist.className).toContain('w-full');
    expect(tablist.className).toContain('justify-start');
    expect(tablist.className).toContain('p-0');
    expect(tablist.className).toContain('overflow-x-auto');
    expect(tablist.className).toContain('overflow-y-hidden');
    expect(tablist.className).toContain('flex-nowrap');

    const tabs = within(tablist).getAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent?.trim())).toEqual([
      'Overview',
      'Details',
      'History',
    ]);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    expect(tabs[0].className).toContain('after:bg-primary');
    expect(tabs[0].className).toContain('after:bottom-0');
    expect(tabs[0].className).not.toMatch(/after:bottom-\[/);
    expect(tabs[0].className).toContain('rounded-none');
    expect(screen.getByText('Overview panel')).toBeTruthy();

    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('Details panel')).toBeTruthy();

    fireEvent.keyDown(tabs[1], { key: 'End' });
    expect(tabs[2].getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('History panel')).toBeTruthy();

    fireEvent.keyDown(tabs[2], { key: 'Home' });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    expectNamedControls(createAgent());
  });

  it('supports vertical orientation with variant="line" and arrow key navigation', () => {
    render(
      <Tabs defaultValue="first" orientation="vertical">
        <TabsList variant="line" aria-label="Vertical sections">
          <TabsTrigger value="first">First</TabsTrigger>
          <TabsTrigger value="second">Second</TabsTrigger>
        </TabsList>
        <TabsContent value="first">First content</TabsContent>
        <TabsContent value="second">Second content</TabsContent>
      </Tabs>,
    );

    const tablist = screen.getByRole('tablist', { name: 'Vertical sections' });
    expect(tablist.getAttribute('aria-orientation')).toBe('vertical');
    expect(tablist.className).toContain('border-r');

    const tabs = within(tablist).getAllByRole('tab');
    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: 'ArrowDown' });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('Second content')).toBeTruthy();

    fireEvent.keyDown(tabs[1], { key: 'ArrowUp' });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    expectNamedControls(createAgent());
  });

  it('renders variant="default" as a compact segmented pill with crisp active shadow and keyboard/click switching', () => {
    render(
      <Tabs defaultValue="ai">
        <TabsList aria-label="Design mode">
          <TabsTrigger value="ai">AI Generate</TabsTrigger>
          <TabsTrigger value="customize">Customize</TabsTrigger>
          <TabsTrigger value="css">External CSS</TabsTrigger>
        </TabsList>
        <TabsContent value="ai">AI panel</TabsContent>
        <TabsContent value="customize">Customize panel</TabsContent>
        <TabsContent value="css">CSS panel</TabsContent>
      </Tabs>,
    );

    const tablist = screen.getByRole('tablist', { name: 'Design mode' });
    expect(tablist.getAttribute('data-variant')).toBe('default');
    expect(tablist.className).toContain('bg-muted');
    expect(tablist.className).toContain('rounded-xl');
    expect(tablist.className).toContain('p-1');
    expect(tablist.className).not.toContain('border-b');

    const tabs = within(tablist).getAllByRole('tab');
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    expect(tabs[0].className).toContain('rounded-lg');
    expect(tabs[0].className).toContain('py-1.5');
    expect(tabs[0].className).toContain('text-xs');
    expect(tabs[0].className).toContain('data-selected:bg-background');
    expect(tabs[0].className).toContain('data-selected:shadow-xs');
    expect(tabs[0].className).toContain('data-selected:text-foreground');
    expect(tabs[0].className).toContain('text-muted-foreground');
    expect(screen.getByText('AI panel')).toBeTruthy();

    fireEvent.click(tabs[1]);
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('Customize panel')).toBeTruthy();

    tabs[1].focus();
    fireEvent.keyDown(tabs[1], { key: 'ArrowRight' });
    expect(tabs[2].getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('CSS panel')).toBeTruthy();

    expectNamedControls(createAgent());
  });
});
