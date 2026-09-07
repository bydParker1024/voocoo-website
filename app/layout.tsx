import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {
  title: '唯卡 WEIKA｜汽车窗膜 · 漆面保护膜',
  description: '唯卡汽车膜，探索汽车窗膜、漆面保护膜及专业服务。精致的保护，为不凡而生。',
  icons: { icon: '/favicon.svg' },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
