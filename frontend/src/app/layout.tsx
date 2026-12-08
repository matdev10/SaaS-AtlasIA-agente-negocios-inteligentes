import type { Metadata } from 'next';
import localFont from 'next/font/local';

import { SupportFab } from '@/components/SupportFab';
import './globals.css';

export const metadata: Metadata = {
  title: 'AtlasIA',
  description: 'Panel de administración AtlasIA',
};

const bebas = localFont({
  src: '../fonts/bebas-neue-latin.woff2',
  weight: '400',
  variable: '--font-login-display',
});

const dmSans = localFont({
  src: '../fonts/dm-sans-latin.woff2',
  weight: '400 700',
  variable: '--font-login-body',
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${bebas.variable} ${dmSans.variable}`}>
      <body>
        {children}
        <SupportFab />
      </body>
    </html>
  );
}
