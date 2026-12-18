// The proxy checks publication before streaming. Keep dynamic slug resolution
// inside this boundary so the shared layout can be prefetched.
export default function InvitationLoading() {
  return <main aria-busy="true" />;
}
