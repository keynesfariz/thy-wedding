import type { Metadata } from 'next';
import { Geist, Geist_Mono, Outfit } from 'next/font/google';

import '../globals.css';
import { Toaster } from '@/components/ui/toast';
import { ThemeProvider } from '@/components/theme-provider';
import { cn } from '@/lib/utils';

const outfitHeading = Outfit({
  subsets: ['latin'],
  variable: '--font-heading',
});

const geist = Geist({
  subsets: ['latin'],
  variable: '--font-sans',
});

const fontMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: 'ThyWedding',
  description:
    'Design, customize, and publish editorial digital wedding invitations.',
};

export default function SaasRootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        'antialiased',
        fontMono.variable,
        'font-sans',
        geist.variable,
        outfitHeading.variable,
      )}>
      <body>
        <ThemeProvider>
          {children}
          <Toaster data-slot="toaster" />
        </ThemeProvider>
      </body>
    </html>
  );
}
