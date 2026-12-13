import { copyFile, mkdir } from 'node:fs/promises';

const recoveryDirectory = new URL('../dist/reset-password/', import.meta.url);
await mkdir(recoveryDirectory, { recursive: true });
await copyFile(new URL('../dist/index.html', import.meta.url), new URL('index.html', recoveryDirectory));
