import type { Metadata } from 'next';
import { IBM_Plex_Sans_Arabic, Inter, JetBrains_Mono, Sora, Vazirmatn } from 'next/font/google';
import { Suspense, type ReactNode } from 'react';
import { PREPAINT_SCRIPT } from '@/lib/prefs';
import { ClientRoot } from '@/shell/ClientRoot';
import './globals.css';

const inter = Inter({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--og-inter', display: 'swap' });
const sora = Sora({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--og-sora', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--og-jetbrains', display: 'swap' });
const plex = IBM_Plex_Sans_Arabic({ subsets: ['arabic'], weight: ['400', '500', '600'], variable: '--og-plex-arabic', display: 'swap' });
const vazir = Vazirmatn({ subsets: ['arabic'], weight: ['400', '500', '600', '700'], variable: '--og-vazirmatn', display: 'swap' });

export const metadata: Metadata = {
  title: 'Mehran Planner Admin',
  description: 'Mehran Planner Platform Admin',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" dir="ltr" data-theme="dark" className={[inter.variable, sora.variable, mono.variable, plex.variable, vazir.variable].join(' ')} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREPAINT_SCRIPT }} />
      </head>
      <body>
        <Suspense fallback={null}>
          <ClientRoot />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
