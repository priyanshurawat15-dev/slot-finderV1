// prisma.config.ts
import 'dotenv/config';
import { defineConfig } from 'prisma';

export default defineConfig({
  generator: {
    client: {
      provider: 'prisma-client-js',
    },
  },
  datasource: {
    db: {
      provider: 'postgresql',
      url: process.env.DATABASE_URL,
      directUrl: process.env.DIRECT_URL,
    },
  },
});
