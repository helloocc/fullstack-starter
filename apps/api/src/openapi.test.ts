import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openapi } from './openapi.ts';

test('OpenAPI describes request fields and paginated responses', () => {
  const paths = openapi.paths;
  const userCreate = JSON.stringify(paths['/users'].post);
  const userList = JSON.stringify(paths['/users'].get);
  const rolePermissions = JSON.stringify(paths['/roles/{id}/permissions'].put);
  assert.match(userCreate, /"email"/);
  assert.match(userCreate, /"password"/);
  assert.match(userList, /"items"/);
  assert.match(userList, /"total"/);
  assert.match(rolePermissions, /"permissionIds"/);
});
