import type { ApiRoutes } from '@starter/api-client';

export type Me = ApiRoutes['/me'];
export type Page<T> = { items: T[]; total: number; page: number; size: number };
export type User = ApiRoutes['/users']['items'][number];
export type Role = ApiRoutes['/roles'][number];
export type Permission = ApiRoutes['/permissions'][number];
export type Audit = ApiRoutes['/audit-logs']['items'][number];
