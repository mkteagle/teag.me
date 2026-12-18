import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../lib/db/schema";
import { expireQrCodes } from "../lib/db/qr-cleanup";

export default {
  async scheduled(_controller, env) {
    const client = postgres(env.DB.connectionString, { max: 1, prepare: false, connect_timeout: 10 });
    try {
      const db = drizzle(client, { schema });
      await expireQrCodes(db, (keys) => env.QR_ASSETS.delete(keys));
      console.info("QR cleanup completed");
    } finally {
      await client.end({ timeout: 5 });
    }
  },
} satisfies ExportedHandler<Env>;
