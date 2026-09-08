import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {
  title: 'VooCoo 唯卡｜汽车漆面保护膜',
  description: 'VooCoo 唯卡，探索汽车漆面保护膜、汽车窗膜及专业服务。精致的保护，为不凡而生。',
  alternates: { canonical: '/' },
  openGraph: { type: 'website', locale: 'zh_CN', title: 'VooCoo 唯卡｜汽车漆面保护膜', description: 'VooCoo 唯卡，探索汽车漆面保护膜、汽车窗膜及专业服务。精致的保护，为不凡而生。' },
  icons: { icon: '/favicon.svg' },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
