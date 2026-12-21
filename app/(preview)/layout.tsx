import type { Metadata } from 'next';
import { preconnect } from 'react-dom';

export const metadata: Metadata = {
  title: 'Design Preview | ThyWedding',
};

export default function PreviewRootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  preconnect('https://fonts.googleapis.com');
  preconnect('https://fonts.gstatic.com', { crossOrigin: 'anonymous' });

  return (
    <html lang="en">
      <head>
        {/* Use UI SDK constructed stylesheets without tying this shared layout to a request. */}
        <meta property="csp-nonce" />
      </head>
      <body>{children}</body>
    </html>
  );
}
