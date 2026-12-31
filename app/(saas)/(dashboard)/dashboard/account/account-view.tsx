import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/saas-page-header';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import type { Tables } from '@/lib/supabase/database.types';
import { formatUtcTimestamp } from '@/lib/billing/format';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TableCaption,
} from '@/components/ui/table';
import Link from 'next/link';
import {
  CreditTopupSection,
  TopupOrderHistoryCard,
  type CreditPackOption,
  type CreditTopupOrderView,
} from './credit-topup-section';
import { Name } from './name';

type Transaction = Pick<
  Tables<'ai_credit_transactions'>,
  'id' | 'bucket' | 'reason' | 'delta' | 'created_at' | 'note'
>;

export function AccountView({
  name,
  email,
  balance,
  transactions,
  page,
  packs,
  orders,
}: {
  name: string;
  email?: string;
  balance: number;
  transactions: Transaction[];
  page: number;
  packs: CreditPackOption[];
  orders: CreditTopupOrderView[];
}) {
  return (
    <>
      <PageHeader
        title="Account & AI Wallet"
        description={email}
        badge={
          <Badge variant="secondary">
            {balance} AI {balance === 1 ? 'Credit' : 'Credits'}
          </Badge>
        }
      />
      <Tabs defaultValue="wallet" className="gap-6">
        <TabsList variant="line" aria-label="Account & AI Wallet">
          <TabsTrigger value="wallet">Wallet Credits</TabsTrigger>
          <TabsTrigger value="packs">Top-Up Packs</TabsTrigger>
          <TabsTrigger value="orders">Order History</TabsTrigger>
          <TabsTrigger value="profile">Profile</TabsTrigger>
        </TabsList>
        <TabsContent value="wallet">
          <Card>
            <CardHeader>
              <CardTitle>
                <h2 className="font-heading text-2xl">
                  {balance} wallet credits
                </h2>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableCaption className="mb-4 text-left">
                  AI credit history
                </TableCaption>
                <TableHeader>
                  <TableRow>
                    <TableHead>Bucket</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Delta</TableHead>
                    <TableHead>Time (UTC)</TableHead>
                    <TableHead>Note</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transactions.slice(0, 50).map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>{row.bucket.replaceAll('_', ' ')}</TableCell>
                      <TableCell>{row.reason.replaceAll('_', ' ')}</TableCell>
                      <TableCell>
                        {row.delta > 0 ? '+' : ''}
                        {row.delta}
                      </TableCell>
                      <TableCell>
                        {formatUtcTimestamp(row.created_at)}
                      </TableCell>
                      <TableCell>{row.note ?? '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {!transactions.length && <p>No transactions yet.</p>}
              <nav className="mt-4 flex gap-5 underline">
                {page > 1 && <Link href={'?page=' + (page - 1)}>Newer</Link>}
                {transactions.length > 50 && (
                  <Link href={'?page=' + (page + 1)}>Older</Link>
                )}
              </nav>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="packs" keepMounted>
          <CreditTopupSection packs={packs} orders={orders} />
        </TabsContent>
        <TabsContent value="orders">
          <TopupOrderHistoryCard orders={orders} />
        </TabsContent>
        <TabsContent value="profile" keepMounted>
          <Name name={name} />
        </TabsContent>
      </Tabs>
    </>
  );
}
