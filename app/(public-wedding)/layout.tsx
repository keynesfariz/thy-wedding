import type { Metadata } from 'next';
import { preconnect } from 'react-dom';

// fallow-ignore-next-line added-suppression -- Next.js 16.4+ route segment config not yet in fallow's nextjs plugin allowlist
// fallow-ignore-next-line unused-export -- Next.js 16.4+ route segment config consumed by the framework
export const ensureStatic = 'prefetch';

export const metadata: Metadata = {
  title: 'Wedding Invitation | ThyWedding',
};

export default function PublicWeddingRootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  preconnect('https://fonts.googleapis.com');
  preconnect('https://fonts.gstatic.com', { crossOrigin: 'anonymous' });

  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
