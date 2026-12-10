// Owned by platform. Tests live next to the server code (vite.config.ts builds the card views from views/).
import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { include: ['src/**/*.test.ts'] } });
