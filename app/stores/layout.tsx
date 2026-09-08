import type { Metadata } from 'next';

export const metadata: Metadata = { title: '门店查询｜VooCoo 唯卡', description: '查询 VooCoo 唯卡门店信息。正式门店资料将在客户确认后更新。', alternates: { canonical: '/stores/' }, openGraph: { title: '门店查询｜VooCoo 唯卡', description: '查询 VooCoo 唯卡门店信息。正式门店资料将在客户确认后更新。' } };
export default function StoresLayout({ children }: Readonly<{ children: React.ReactNode }>) { return children; }
