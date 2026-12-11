import './globals.css';
import 'antd/dist/reset.css';
import type { Metadata } from 'next';
import { Providers } from './providers';
export const metadata: Metadata = { title: 'Fullstack Starter', description: 'Admin template' };
export default function RootLayout({ children }: { children: React.ReactNode }) { return <html lang="zh-CN"><body className="min-h-screen"> <Providers>{children}</Providers></body></html>; }
