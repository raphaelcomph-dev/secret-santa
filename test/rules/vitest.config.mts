import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Firestore rules against the emulator (`npm run test:rules`), in Node, outside the Angular build.
export default defineConfig({
    root: fileURLToPath(new URL('../../', import.meta.url)),
    test: {
        include: ['test/rules/**/*.test.ts'],
        environment: 'node',
        fileParallelism: false,
    },
});
