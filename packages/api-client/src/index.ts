import type { ApiResponse } from '@starter/shared';
import type { ApiRoutes } from '@starter/validators';

export type { ApiRoutes } from '@starter/validators';

export class ApiError extends Error {
  constructor(message: string, public readonly code: string, public readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

export function api<Path extends keyof ApiRoutes>(path: Path, init?: RequestInit): Promise<ApiRoutes[Path]>;
export function api<T>(path: string, init?: RequestInit): Promise<T>;
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, { ...init, credentials: 'same-origin', headers });
  } catch (cause) {
    if (cause instanceof Error && cause.name === 'AbortError') throw cause;
    throw new ApiError('网络连接失败，请稍后重试', 'NETWORK_ERROR', 0);
  }

  let body: ApiResponse<T>;
  try {
    body = await response.json() as ApiResponse<T>;
  } catch {
    throw new ApiError('服务器返回了无法识别的响应', 'INVALID_RESPONSE', response.status);
  }

  if (!body || typeof body !== 'object' || typeof body.success !== 'boolean') {
    throw new ApiError('服务器返回了无法识别的响应', 'INVALID_RESPONSE', response.status);
  }
  if (!response.ok || !body.success) {
    throw new ApiError(body.message || '请求失败', 'code' in body ? body.code : 'HTTP_ERROR', response.status);
  }
  return body.data;
}
