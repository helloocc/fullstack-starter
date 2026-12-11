'use client';

import { ConfigProvider } from 'antd';
import type { ReactNode } from 'react';

export function Providers({ children }: { children: ReactNode }) {
  return <ConfigProvider theme={{
    token: {
      colorPrimary: '#00A76F',
      colorLink: '#00A76F',
      colorLinkHover: '#007867',
      colorLinkActive: '#007867',
      colorInfo: '#00B8D9',
      colorSuccess: '#22C55E',
      colorWarning: '#FFAB00',
      colorError: '#FF5630',
      colorBgLayout: '#F4F6F8',
      colorText: '#1C252E',
      colorTextSecondary: '#637381',
      colorBorder: '#DFE3E8',
      borderRadius: 10,
      controlHeight: 40,
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    },
    components: {
      Card: { headerFontSize: 15, headerHeight: 52, colorBgContainer: '#FFFFFF' },
      Table: { headerBg: '#F4F6F8', headerColor: '#637381', rowHoverBg: '#F4F6F8' },
      Menu: {
        itemBorderRadius: 8,
        itemHeight: 42,
        itemColor: '#637381',
        itemHoverColor: '#1C252E',
        itemHoverBg: '#F4F6F8',
        itemSelectedColor: '#007867',
        itemSelectedBg: '#EAF8F2',
        subMenuItemBg: '#FFFFFF',
      },
    },
  }}>{children}</ConfigProvider>;
}
