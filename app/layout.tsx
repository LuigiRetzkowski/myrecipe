import type { Metadata, Viewport } from 'next'
import { Inter, Lora } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' })
const lora = Lora({ subsets: ['latin'], variable: '--font-display' })

export const metadata: Metadata = {
  title: 'MyRecipe',
  description: 'You are an adult now. You decide what you eat; and you could eat anything in the world!',
  appleWebApp: { capable: true, title: 'MyRecipe', statusBarStyle: 'default' },
  icons: { apple: '/icons/apple-touch-icon.png' },
}

export const viewport: Viewport = {
  themeColor: '#3F8A4C',
}

// Browser wallet extensions (MetaMask, Coinbase Wallet, Phantom, ...) inject
// `window.ethereum` into every page and throw "can't redefine non-configurable
// property 'ethereum'" when two of them collide. This app never uses web3, so
// keep that noise out of the Next.js dev error overlay. The script is inlined in
// <head> so it registers its listeners before any Next.js client code runs.
const suppressWalletExtensionErrors = `
(function () {
  function isWalletError(message) {
    return (
      typeof message === 'string' &&
      /ethereum|web3|metamask|solana/i.test(message) &&
      /redefine|defineProperty|non-configurable/i.test(message)
    );
  }
  window.addEventListener(
    'error',
    function (event) {
      var message = event.message || (event.error && event.error.message) || '';
      if (isWalletError(message)) {
        event.stopImmediatePropagation();
        event.preventDefault();
      }
    },
    true
  );
  window.addEventListener(
    'unhandledrejection',
    function (event) {
      var reason = event.reason;
      var message = (reason && reason.message) || (typeof reason === 'string' ? reason : '');
      if (isWalletError(message)) {
        event.stopImmediatePropagation();
        event.preventDefault();
      }
    },
    true
  );
})();
`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${lora.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: suppressWalletExtensionErrors }} />
      </head>
      <body className={inter.className}>
        {children}
      </body>
    </html>
  )
}
