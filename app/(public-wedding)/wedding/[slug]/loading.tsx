// The shared wedding/[slug] layout keeps the invitation shell mounted while
// dynamic page segments stream into <main className="tw-page-main">.
export default function InvitationLoading() {
  return <div aria-busy="true" />;
}
