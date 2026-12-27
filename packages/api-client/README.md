# 小程序与 App 接入

使用 `@starter/api-client` 的 `createApiClient`，将 `baseUrl` 设置为可访问的 HTTPS API 服务地址。微信小程序还需将该域名加入 request 合法域名。客户端自动添加 `/api/v1`，请求体使用 `JSON.stringify`。登录和会话管理由各端负责，当前 API 使用 Better Auth 会话 Cookie。以下示例中的 `readSessionCookie` 由项目实现，返回当前会话的 Cookie 请求头值（仅名称和值），未登录时返回空字符串。

```ts
import { createApiClient } from '@starter/api-client';

const options = {
  baseUrl: 'https://api.example.com',
  async getAuthHeaders(): Promise<Record<string, string>> {
    const cookie = await readSessionCookie();
    return cookie ? { Cookie: cookie } : {};
  },
};

// 微信小程序
const miniApi = createApiClient({
  ...options,
  transport: ({ url, method, headers, body }) => new Promise((resolve, reject) => {
    wx.request({
      url,
      method: method as 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
      header: headers,
      data: body,
      dataType: 'json',
      success: ({ statusCode, data }) => resolve({ status: statusCode, body: data }),
      fail: reject,
    });
  }),
});

// 支持 fetch 和手动设置 Cookie 的 App
const appApi = createApiClient({
  ...options,
  async transport({ url, ...init }) {
    const response = await fetch(url, init);
    return { status: response.status, body: await response.json().catch(() => null) };
  },
});

// 各端使用自己的客户端
const health = await miniApi('/health');
const me = await appApi('/me');
```

若 App 的网络库自动管理 Cookie，省略 `getAuthHeaders` 并按平台要求启用会话凭据。业务接口返回 401 时由客户端引导重新登录，403 表示账号禁用或权限不足。Better Auth 登录和退出接口使用其原生响应格式。
