import type { ApiRoutes } from '@starter/validators';

export type { ApiRoutes } from '@starter/validators';

export class ApiError extends Error {
  constructor(message: string, public readonly code: string, public readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

export type ApiRequest = {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
};

type ApiResult = { status: number; body: unknown };
type ClientOptions = {
  baseUrl: string;
  transport: (request: ApiRequest) => Promise<ApiResult>;
  getAuthHeaders?: () => Record<string, string> | Promise<Record<string, string>>;
};
type RequestOptions = Partial<Omit<ApiRequest, 'url'>>;

function apiPath(path: string) {
  const pathname = path.split('?')[0];
  if (!path.startsWith('/') || path.startsWith('//') || /[\\#]/.test(path) || [...path].some(char => char < ' ') ||
      pathname.split('/').some(segment => /^\.{1,2}$/.test(segment.replace(/%2e/gi, '.')))) {
    throw new TypeError('Expected a relative API path starting with /');
  }
  return '/api/v1' + path;
}

function networkError(cause: unknown): never {
  if (cause && typeof cause === 'object' && 'name' in cause && cause.name === 'AbortError') throw cause;
  throw new ApiError('网络连接失败，请稍后重试', 'NETWORK_ERROR', 0);
}

function unwrap<T>({ status, body }: ApiResult): T {
  if (!body || typeof body !== 'object' || !('success' in body) || typeof body.success !== 'boolean') {
    throw new ApiError('服务器返回了无法识别的响应', 'INVALID_RESPONSE', status);
  }
  if (status < 200 || status >= 300 || !body.success) {
    const message = 'message' in body && typeof body.message === 'string' && body.message;
    const code = 'code' in body && typeof body.code === 'string' && body.code;
    throw new ApiError(message || '请求失败', code || 'HTTP_ERROR', status);
  }
  if (!('data' in body)) throw new ApiError('服务器返回了无法识别的响应', 'INVALID_RESPONSE', status);
  return body.data as T;
}

export function createApiClient({ baseUrl, transport, getAuthHeaders }: ClientOptions) {
  const root = baseUrl.replace(/\/+$/, '');
  if (!/^https?:\/\/[^\s/?#@\\]+$/i.test(root)) throw new TypeError('Expected an HTTP(S) API origin');

  function request<Path extends keyof ApiRoutes>(path: Path, init?: RequestOptions): Promise<ApiRoutes[Path]>;
  function request<T>(path: string, init?: RequestOptions): Promise<T>;
  async function request<T>(path: string, init: RequestOptions = {}): Promise<T> {
    const url = root + apiPath(path);
    const headers: Record<string, string> = Object.create(null);
    const authHeaders = await getAuthHeaders?.();
    for (const source of [authHeaders, init.headers]) {
      for (const [name, value] of Object.entries(source ?? {})) headers[name.toLowerCase()] = value;
    }
    if (init.body !== undefined) headers['content-type'] ??= 'application/json';
    const result = await transport({ url, method: init.method ?? 'GET', headers, body: init.body }).catch(networkError);
    return unwrap<T>(result);
  }
  return request;
}

export function api<Path extends keyof ApiRoutes>(path: Path, init?: RequestInit): Promise<ApiRoutes[Path]>;
export function api<T>(path: string, init?: RequestInit): Promise<T>;
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const url = apiPath(path);
  const headers = new Headers(init?.headers);
  if (init?.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  const response = await fetch(url, { ...init, credentials: 'same-origin', headers }).catch(networkError);
  const body = await response.json().catch((cause: unknown) => {
    if (cause instanceof Error && cause.name === 'AbortError') throw cause;
    return null;
  });
  return unwrap<T>({ status: response.status, body });
}
