import type { Metadata } from 'next';
import Link from 'next/link';
import '../../brand/tokens.css';
import './globals.css';
import { WalletProvider } from '@/components/Wallet';
import { Header } from '@/components/Header';

export const metadata: Metadata = {
  title: { default: 'RIVAL · Play. Compete. Repeat.', template: '%s · RIVAL' },
  description: 'RIVAL Originals: provably fair games played with free virtual credits.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <WalletProvider>
          <Header />
          <main>{children}</main>
          <footer className="site-foot">
            <div className="wrap foot-row">
              <img src="/brand/rival-wordmark-dark.svg" alt="RIVAL" height={14} />
              <p>Prototype. Virtual credits only: no deposits, no withdrawals, no cash value. 18+. <Link href="/fairness">How fairness works</Link></p>
            </div>
          </footer>
        </WalletProvider>
      </body>
    </html>
  );
}
