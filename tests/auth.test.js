import assert from 'node:assert/strict';
import test from 'node:test';
import { authErrorMessage, authPath, EMAIL_PATTERN, MIN_PASSWORD_LENGTH, readAuthCallback } from '../src/lib/auth.js';

test('локальные адреса и адреса Pages ведут в нужный каталог', () => {
  assert.equal(authPath(), '/');
  assert.equal(authPath('/', '/BookShelves/'), '/BookShelves/');
  assert.equal(authPath('/reset-password/', '/BookShelves/'), '/BookShelves/reset-password/');
});

test('страница восстановления распознаётся с завершающим слешем и без него', () => {
  for (const suffix of ['', '/']) {
    const url = new URL(`https://example.test/BookShelves/reset-password${suffix}`);
    assert.deepEqual(readAuthCallback(url, '/BookShelves/'), { recovery: true, error: null });
  }
  const wrongBase = new URL('https://example.test/reset-password/');
  assert.deepEqual(readAuthCallback(wrongBase, '/BookShelves/'), { recovery: false, error: null });
});

test('тип восстановления и код ошибки читаются из ссылки Supabase', () => {
  const callback = new URL('https://example.test/#type=recovery&error_code=otp_expired');
  assert.deepEqual(readAuthCallback(callback), { recovery: true, error: 'otp_expired' });
  const rejected = new URL('https://example.test/?error=access_denied');
  assert.deepEqual(readAuthCallback(rejected), { recovery: false, error: 'access_denied' });
});

test('форма принимает корректный email и требует пароль от восьми символов', () => {
  assert.ok(EMAIL_PATTERN.test('reader@example.test'));
  assert.equal(EMAIL_PATTERN.test('reader@example'), false);
  assert.equal(EMAIL_PATTERN.test('reader name@example.test'), false);
  assert.equal(MIN_PASSWORD_LENGTH, 8);
});

test('ошибки восстановления подсказывают следующее действие', () => {
  assert.match(authErrorMessage({ code: 'otp_expired' }), /Запросите новое письмо/);
  assert.match(authErrorMessage({ status: 429 }), /Подождите/);
  assert.match(authErrorMessage({ code: 'weak_password' }), /не менее 8 символов/);
  assert.match(authErrorMessage({ code: 'same_password' }), /отличается от прежнего/);
  assert.equal(authErrorMessage({ code: 'unexpected' }, 'Повторите попытку.'), 'Повторите попытку.');
});
