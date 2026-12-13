import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { chromium } from 'playwright-core';

const { SMOKE_BASE_URL, SMOKE_TEST_EMAIL, SMOKE_TEST_PASSWORD } = process.env;
if (!SMOKE_BASE_URL || !SMOKE_TEST_EMAIL || !SMOKE_TEST_PASSWORD) {
  throw new Error('Укажите SMOKE_BASE_URL, SMOKE_TEST_EMAIL и SMOKE_TEST_PASSWORD.');
}
const site = new URL(SMOKE_BASE_URL);
if (site.protocol !== 'https:' || site.username || site.password) {
  throw new Error('Для smoke-теста нужен HTTPS-адрес без учётных данных.');
}

test('вход, сохранение книги, перезагрузка и выход на опубликованном сайте', { timeout: 90_000 }, async () => {
  const browser = await chromium.launch();
  const title = `Проверка Shelves ${randomUUID()}`;
  let step = 'открытие сайта';
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(12_000);
    const response = await page.goto(site.href, { waitUntil: 'domcontentloaded' });
    if (!response?.ok() || new URL(page.url()).origin !== site.origin) {
      throw new Error('Опубликованный сайт недоступен по указанному адресу.');
    }
    const login = page.getByRole('heading', { name: 'С возвращением' });
    const catalog = page.getByRole('heading', { name: 'Каталог', exact: true });
    const book = page.getByRole('heading', { name: title, exact: true });
    const removeBook = page.getByRole('button', { name: `Удалить ${title}`, exact: true });

    step = 'вход тестового аккаунта';
    await login.waitFor();
    await page.getByLabel('Электронная почта').fill(SMOKE_TEST_EMAIL);
    await page.getByLabel('Пароль', { exact: true }).fill(SMOKE_TEST_PASSWORD);
    await page.getByRole('button', { name: 'Войти', exact: true }).click();
    await catalog.waitFor();

    try {
      step = 'создание книги';
      await page.getByRole('button', { name: /Добавить книгу/ }).click();
      const dialog = page.getByRole('dialog', { name: 'Новая книга' });
      await dialog.getByLabel('Название книги').fill(title);
      await dialog.getByLabel('Автор').fill('Тестовый автор');
      await dialog.getByRole('button', { name: 'Сохранить книгу' }).click();
      await book.waitFor();

      step = 'проверка книги после обновления';
      await page.reload({ waitUntil: 'domcontentloaded' });
      await catalog.waitFor();
      await book.waitFor();
    } finally {
      if (await removeBook.isVisible()) {
        page.once('dialog', (confirmation) => confirmation.accept());
        await removeBook.click();
        await book.waitFor({ state: 'hidden' });
      }
    }

    step = 'выход из аккаунта';
    await page.getByRole('button', { name: 'Выйти', exact: true }).click();
    await login.waitFor();
  } catch {
    // Browser errors can contain values passed to fill(). Report only the step.
    throw new Error(`Ошибка smoke-теста на шаге «${step}».`);
  } finally {
    await browser.close();
  }
});
