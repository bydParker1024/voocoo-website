import { pageMetadata } from '@/content/metadata';
import './globals.css';
export const metadata = { ...pageMetadata('home'), icons: { icon: '/favicon.png' } };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
