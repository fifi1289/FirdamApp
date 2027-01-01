import './globals.css';
import type { Metadata } from 'next';
import { IBM_Plex_Sans_Arabic, Inter, Plus_Jakarta_Sans } from 'next/font/google';

import { ThemeProvider } from '@/components/theme/theme-provider';
import { AuthProvider } from '@/components/auth/auth-provider';
import { Analytics } from '@/components/consent/analytics';
import { Toaster } from '@/components/ui/sonner';
import { SITE } from '@/lib/site';
import { cookies, headers } from 'next/headers';
import { LANG_COOKIE, asLang, isEnglishOnlyPath, isRTL, langFromHeader } from '@/lib/i18n';

// Brand guide: Plus Jakarta Sans (primary), Inter (secondary), IBM Plex Sans Arabic.
const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-sans' });
const display = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-display' });
const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const arabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic'],
  weight: ['400', '500', '600'],
  variable: '--font-arabic',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: 'Firdam — One Home for Your Muslim Life',
    template: '%s · Firdam',
  },
  description:
    'Firdam is the digital home for Muslim families: halal recipes and meal planning, Ramadan, shopping list and pantry, prayer times, fasting and zakat — in one calm app.',
  applicationName: 'Firdam',
  itunes: { appId: SITE.appStoreId },
  // Firdam translates itself (English, French, Arabic): stop browsers from re-translating pages.
  other: { google: 'notranslate' },
  keywords: [
    'Firdam',
    'Muslim family app',
    'halal recipes',
    'halal meal planner',
    'prayer times',
    'Ramadan planner',
    'iftar recipes',
    'suhoor',
    'zakat calculator',
    'shopping list',
  ],
  authors: [{ name: 'Firdam' }],
  creator: 'Firdam',
  publisher: 'Firdam',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F8F4EE' },
    { media: '(prefers-color-scheme: dark)', color: '#18120F' },
  ],
  icons: {
    icon: [
      { url: '/images/logo.png', type: 'image/png' },
    ],
    apple: [
      { url: '/images/logo.png', type: 'image/png' },
    ],
  },
  openGraph: {
    type: 'website',
    siteName: 'Firdam',
    title: 'Firdam — One Home for Your Muslim Life',
    description:
      'Halal meals, Ramadan, shopping, prayer times and family life — together in one calm app for Muslim families.',
    images: [
      {
        url: '/images/logo.png',
        width: 1024,
        height: 1024,
        alt: 'Firdam — One Home for Your Muslim Life',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Firdam — One Home for Your Muslim Life',
    description:
      'Halal meals, Ramadan, shopping, prayer times and family life — in one app for Muslim families.',
    images: ['/images/logo.png'],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The visitor's language (their choice, else their browser's). Reading the
  // cookie here also renders every page per request, in that language.
  const lang = isEnglishOnlyPath(headers().get('x-firdam-path'))
    ? 'en'
    : asLang(cookies().get(LANG_COOKIE)?.value) ?? langFromHeader(headers().get('accept-language'));
  return (
    <html lang={lang} dir={isRTL(lang) ? 'rtl' : 'ltr'} translate="no" className="notranslate" suppressHydrationWarning>
      <body
        className={`${jakarta.variable} ${display.variable} ${inter.variable} ${arabic.variable} font-sans antialiased`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <AuthProvider>
            {children}
            <Toaster richColors closeButton />
            <Analytics />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
