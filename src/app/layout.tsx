import type { Metadata } from 'next';
import '../../brand/tokens.css';
import './globals.css';
import { WalletProvider } from '@/components/Wallet';
import { Shell } from '@/components/Shell';

export const metadata: Metadata = {
  title: { default: 'RIVAL · Play. Compete. Repeat.', template: '%s · RIVAL' },
  description: 'RIVAL Originals: provably fair games played with free virtual credits.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* set the saved colour theme before first paint, so the page does not flash the default */}
        <script dangerouslySetInnerHTML={{ __html: "try{document.documentElement.dataset.theme=localStorage.getItem('rival-theme')||'night'}catch(e){}" }} />
      </head>
      <body>
        <WalletProvider>
          <Shell>{children}</Shell>
        </WalletProvider>
      </body>
    </html>
  );
}
