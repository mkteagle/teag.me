import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../lib/db/schema";
import { expireQrCodes } from "../lib/db/qr-cleanup";

export default {
  async scheduled(_controller, env) {
    const client = postgres(env.DATABASE_URL, { max: 1, prepare: false, connect_timeout: 10 });
    try {
      const db = drizzle(client, { schema });
      await expireQrCodes(db, (keys) => env.QR_ASSETS.delete(keys));
    } finally {
      await client.end({ timeout: 5 });
    }
  },
} satisfies ExportedHandler<Env>;
