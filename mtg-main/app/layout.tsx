import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { Providers } from '@/components/providers';
import { Navigation } from '@/components/navigation';
import { Footer } from '@/components/footer';
import { CookieConsentBanner } from '@/components/cookie-consent-banner';
import { Toaster } from '@/components/ui/toaster';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'MTG Cube Rec - Cube Recommendation Platform',
  description: 'Data-driven insights and recommendations for Magic: The Gathering cube designers',
  keywords: ['MTG', 'Magic', 'Cube', 'Draft', 'Recommendations'],
};

const umamiUrl = process.env.NEXT_PUBLIC_UMAMI_URL;
const umamiWebsiteId = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        <Providers>
          <div className="relative flex min-h-screen flex-col">
            <Navigation />
            <main className="flex-1">{children}</main>
            <Footer />
          </div>
          <Toaster />
          <CookieConsentBanner umamiUrl={umamiUrl} umamiWebsiteId={umamiWebsiteId} />
        </Providers>
      </body>
    </html>
  );
}
