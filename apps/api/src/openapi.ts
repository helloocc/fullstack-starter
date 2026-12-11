import { z } from 'zod';
import { auditRecord, meRecord, pageOf, permissionIdsInput, permissionRecord, profileInput, roleIdsInput, roleInput, roleRecord, settingsInput, userInput, userRecord, userUpdateInput } from '@starter/validators';

const schema = (value: z.ZodType) => {
  const json = z.toJSONSchema(value);
  delete json.$schema;
  return json;
};
const content = (value: z.ZodType) => ({ 'application/json': { schema: schema(value) } });
const success = (value: z.ZodType) => z.object({ success: z.literal(true), data: value, message: z.string() });
const failure = z.object({ success: z.literal(false), data: z.null(), message: z.string(), code: z.string() });
const response = (description: string, value: z.ZodType) => ({ description, content: content(value) });
const errors = { '400': response('Invalid request', failure), '401': response('Authentication required', failure), '403': response('Permission denied', failure), '404': response('Not found', failure), '409': response('Conflict', failure), '500': response('Server error', failure) };
const operation = (summary: string, result: z.ZodType, options: { body?: z.ZodType; query?: object[]; path?: object[]; status?: '200' | '201'; public?: boolean } = {}) => ({
  summary,
  ...(!options.public ? { security: [{ cookieAuth: [] }] } : {}),
  ...((options.query || options.path) ? { parameters: [...(options.path || []), ...(options.query || [])] } : {}),
  ...(options.body ? { requestBody: { required: true, content: content(options.body) } } : {}),
  responses: { [options.status || '200']: response('Success', success(result)), ...errors },
});
const authOperation = (summary: string, body?: z.ZodType, publicRoute = false) => ({
  summary,
  description: 'Better Auth native response; see Better Auth API for its full response shape.',
  ...(!publicRoute ? { security: [{ cookieAuth: [] }] } : {}),
  ...(body ? { requestBody: { required: true, content: content(body) } } : {}),
  responses: { '200': { description: 'Better Auth response', content: { 'application/json': { schema: { type: 'object' } } } }, '400': response('Invalid request', failure), '401': response('Authentication required', failure) },
});
const pathId = { name: 'id', in: 'path', required: true, schema: { type: 'string' } };
const query = (name: string, type: 'string' | 'integer' = 'string') => ({ name, in: 'query', schema: { type } });
const pageParams = [query('page', 'integer'), query('size', 'integer'), query('search')];
const dashboard = z.object({ users: z.number().int(), roles: z.number().int(), permissions: z.number().int(), recent: z.array(z.object({ id: z.string(), module: z.string(), action: z.string(), createdAt: z.iso.datetime() })) });
const roleBase = roleRecord.omit({ permissions: true, _count: true });

export const openapi = {
  openapi: '3.1.0',
  info: { title: 'Fullstack Starter API', version: '1.0.0' },
  servers: [{ url: '/api/v1' }],
  components: { securitySchemes: { cookieAuth: { type: 'apiKey', in: 'cookie', name: 'better-auth.session_token' } }, schemas: {
    Me: schema(meRecord), User: schema(userRecord), Role: schema(roleRecord), Permission: schema(permissionRecord), Audit: schema(auditRecord), Error: schema(failure),
  } },
  paths: {
    '/health': { get: operation('Health check', z.object({ status: z.string() }), { public: true }) },
    '/auth/sign-in/email': { post: authOperation('Sign in with email or username', z.object({ email: z.string(), password: z.string() }), true) },
    '/auth/sign-out': { post: authOperation('Sign out') },
    '/auth/request-password-reset': { post: authOperation('Request a password reset', z.object({ email: z.email(), redirectTo: z.url().optional() }), true) },
    '/auth/reset-password': { post: authOperation('Set a new password', z.object({ token: z.string().optional(), newPassword: z.string().min(6) }), true) },
    '/auth/get-session': { get: authOperation('Current session') },
    '/auth/change-password': { post: authOperation('Change password', z.object({ currentPassword: z.string(), newPassword: z.string().min(6), revokeOtherSessions: z.boolean().optional() })) },
    '/me': { get: operation('Current user and permissions', meRecord), put: operation('Update own profile', z.object({ id: z.string(), name: z.string() }), { body: profileInput }) },
    '/system/dashboard': { get: operation('Dashboard summary', dashboard) },
    '/system/settings': { get: operation('System settings', z.record(z.string(), z.string())), put: operation('Update system settings', settingsInput, { body: settingsInput }) },
    '/permissions': { get: operation('List permissions', z.array(permissionRecord)) },
    '/roles': { get: operation('List roles', z.array(roleRecord)), post: operation('Create role', roleBase, { body: roleInput, status: '201' }) },
    '/roles/{id}': { put: operation('Update role', roleBase, { path: [pathId], body: roleInput.partial() }), delete: operation('Delete role', z.null(), { path: [pathId] }) },
    '/roles/{id}/permissions': { put: operation('Configure role permissions', z.null(), { path: [pathId], body: permissionIdsInput }) },
    '/users': { get: operation('List users', pageOf(userRecord), { query: [...pageParams, query('status')] }), post: operation('Create user', z.object({ id: z.string() }), { body: userInput, status: '201' }) },
    '/users/{id}': { put: operation('Update user', z.object({ id: z.string(), name: z.string(), disabled: z.boolean() }), { path: [pathId], body: userUpdateInput }), delete: operation('Delete user', z.null(), { path: [pathId] }) },
    '/users/{id}/roles': { put: operation('Assign user roles', z.null(), { path: [pathId], body: roleIdsInput }) },
    '/users/{id}/password-reset': { post: operation('Send a password setup link', z.null(), { path: [pathId] }) },
    '/audit-logs': { get: operation('List audit logs', pageOf(auditRecord), { query: [...pageParams, query('userId'), query('module'), query('action'), query('from'), query('to')] }) },
  },
};
