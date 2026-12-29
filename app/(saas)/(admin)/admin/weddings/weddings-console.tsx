'use client';

import { useLayoutEffect, useMemo, useState } from 'react';
import { AdminDataTable } from '@/app/(saas)/(admin)/admin-data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { TableCell, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatAdminTimestamp } from '@/lib/admin/format';
import {
  filterAdminUsers,
  filterAdminWeddings,
  type AdminCreditTxRow,
  type AdminPaidOrderRef,
  type AdminPaymentHistoryRow,
  type AdminUserRecord,
  type AdminWeddingRecord,
} from '@/lib/admin/weddings';
import { UserDetailSheet } from './user-detail-sheet';
import { WeddingDetailSheet } from './wedding-detail-sheet';

function WeddingsTableCard({
  weddings,
  onInspect,
}: {
  weddings: AdminWeddingRecord[];
  onInspect: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [paid, setPaid] = useState<'all' | 'paid' | 'unpaid'>('all');

  const filtered = useMemo(
    () => filterAdminWeddings(weddings, { query, status, paid }),
    [weddings, query, status, paid],
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>All Weddings</CardTitle>
        <CardDescription>
          Filter by slug, owner, lifecycle status, or paid state.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid gap-3 md:grid-cols-3">
          <Input
            aria-label="Search weddings"
            placeholder="Search slug, owner name, or email..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <NativeSelect
            aria-label="Filter by status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}>
            <NativeSelectOption value="all">All statuses</NativeSelectOption>
            <NativeSelectOption value="draft">Draft</NativeSelectOption>
            <NativeSelectOption value="published">Published</NativeSelectOption>
            <NativeSelectOption value="unpublished">
              Unpublished
            </NativeSelectOption>
            <NativeSelectOption value="archived">Archived</NativeSelectOption>
          </NativeSelect>
          <NativeSelect
            aria-label="Filter by paid state"
            value={paid}
            onChange={(event) =>
              setPaid(event.target.value as 'all' | 'paid' | 'unpaid')
            }>
            <NativeSelectOption value="all">
              All payment states
            </NativeSelectOption>
            <NativeSelectOption value="paid">Paid</NativeSelectOption>
            <NativeSelectOption value="unpaid">Unpaid</NativeSelectOption>
          </NativeSelect>
        </div>

        <AdminDataTable
          isEmpty={filtered.length === 0}
          emptyTitle="No matching Weddings"
          emptyDescription="Adjust your search query or filters."
          headers={[
            { label: 'Slug' },
            { label: 'Owner' },
            { label: 'Status' },
            { label: 'Payment' },
            { label: 'Starter Credits' },
            { label: 'Published' },
            { label: 'Action', alignRight: true },
          ]}>
          {filtered.map((wedding) => (
            <TableRow key={wedding.id}>
              <TableCell className="font-mono text-xs font-medium">
                {wedding.slug}
              </TableCell>
              <TableCell>
                <div className="flex flex-col text-xs">
                  <span className="font-medium">
                    {wedding.owner_name ?? 'Unknown'}
                  </span>
                  <span className="text-muted-foreground">
                    {wedding.owner_email ?? '—'}
                  </span>
                </div>
              </TableCell>
              <TableCell>
                <Badge variant="secondary">{wedding.status}</Badge>
              </TableCell>
              <TableCell>
                <Badge variant={wedding.is_paid ? 'default' : 'outline'}>
                  {wedding.is_paid ? 'Paid' : 'Unpaid'}
                </Badge>
              </TableCell>
              <TableCell className="tabular-nums">
                {wedding.starter_credits_remaining}
              </TableCell>
              <TableCell className="text-muted-foreground text-xs">
                {formatAdminTimestamp(wedding.published_at)}
              </TableCell>
              <TableCell className="text-right">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-label={`Inspect ${wedding.slug}`}
                  onClick={() => onInspect(wedding.id)}>
                  Inspect
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </AdminDataTable>
      </CardContent>
    </Card>
  );
}

function UsersTableCard({
  users,
  onInspect,
}: {
  users: AdminUserRecord[];
  onInspect: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const filtered = useMemo(
    () => filterAdminUsers(users, query),
    [users, query],
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Users &amp; Personal AI Wallets</CardTitle>
        <CardDescription>
          Search user profiles by display name or email to inspect and adjust
          personal wallet credits.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Input
          aria-label="Search users"
          placeholder="Search display name or email..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="max-w-md"
        />

        <AdminDataTable
          isEmpty={filtered.length === 0}
          emptyTitle="No matching users"
          emptyDescription="Try a different name or email filter."
          headers={[
            { label: 'User' },
            { label: 'Wallet Credits' },
            { label: 'Owned Weddings' },
            { label: 'Joined' },
            { label: 'Action', alignRight: true },
          ]}>
          {filtered.map((user) => (
            <TableRow key={user.id}>
              <TableCell>
                <div className="flex flex-col text-xs">
                  <span className="font-medium">
                    {user.display_name || 'Unnamed User'}
                  </span>
                  <span className="text-muted-foreground">
                    {user.email ?? '—'}
                  </span>
                </div>
              </TableCell>
              <TableCell className="tabular-nums">
                {user.wallet_credits_balance}
              </TableCell>
              <TableCell className="tabular-nums">
                {user.wedding_count}
              </TableCell>
              <TableCell className="text-muted-foreground text-xs">
                {formatAdminTimestamp(user.created_at)}
              </TableCell>
              <TableCell className="text-right">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-label={`Inspect ${user.display_name || user.email || 'user'}`}
                  onClick={() => onInspect(user.id)}>
                  Inspect
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </AdminDataTable>
      </CardContent>
    </Card>
  );
}

export function WeddingsConsole({
  weddings,
  users,
  paymentHistories,
  creditTransactions,
  paidOrders,
}: {
  weddings: AdminWeddingRecord[];
  users: AdminUserRecord[];
  paymentHistories: AdminPaymentHistoryRow[];
  creditTransactions: AdminCreditTxRow[];
  paidOrders: AdminPaidOrderRef[];
}) {
  const [selectedWeddingId, setSelectedWeddingId] = useState<string | null>(
    null,
  );
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  useLayoutEffect(
    () => () => {
      setSelectedWeddingId(null);
      setSelectedUserId(null);
    },
    [],
  );

  const selectedWedding =
    weddings.find((w) => w.id === selectedWeddingId) ?? null;
  const selectedUser = users.find((u) => u.id === selectedUserId) ?? null;

  const weddingHistories = selectedWedding
    ? paymentHistories.filter((h) => h.wedding_id === selectedWedding.id)
    : [];
  const weddingCredits = selectedWedding
    ? creditTransactions.filter((tx) => tx.wedding_id === selectedWedding.id)
    : [];
  const weddingPaidOrders = selectedWedding
    ? paidOrders.filter((order) => order.wedding_id === selectedWedding.id)
    : [];
  const userCredits = selectedUser
    ? creditTransactions.filter((tx) => tx.user_id === selectedUser.id)
    : [];

  return (
    <>
      <Tabs defaultValue="weddings" className="flex flex-col gap-4">
        <TabsList aria-label="Support Console Sections">
          <TabsTrigger value="weddings">
            Weddings ({weddings.length})
          </TabsTrigger>
          <TabsTrigger value="users">
            Users &amp; Wallets ({users.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="weddings">
          <WeddingsTableCard
            weddings={weddings}
            onInspect={setSelectedWeddingId}
          />
        </TabsContent>

        <TabsContent value="users">
          <UsersTableCard users={users} onInspect={setSelectedUserId} />
        </TabsContent>
      </Tabs>

      <WeddingDetailSheet
        wedding={selectedWedding}
        paymentHistories={weddingHistories}
        creditTransactions={weddingCredits}
        paidOrders={weddingPaidOrders}
        onClose={() => setSelectedWeddingId(null)}
      />

      <UserDetailSheet
        user={selectedUser}
        creditTransactions={userCredits}
        onClose={() => setSelectedUserId(null)}
      />
    </>
  );
}
