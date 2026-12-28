import { SaasTopbarShell } from '@/components/saas-topbar-shell';
import Setup from '@/components/wedding/setup';

export default async function NewWeddingPage(
  props: PageProps<'/dashboard/new'>,
) {
  return (
    <SaasTopbarShell currentLabel="New Wedding" maxWidthClassName="max-w-2xl">
      <Setup params={props.params} searchParams={props.searchParams} />
    </SaasTopbarShell>
  );
}
