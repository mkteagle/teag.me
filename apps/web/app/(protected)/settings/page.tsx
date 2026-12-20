import { defaultPortrait } from "@/lib/avatars";
import { AvatarSettings } from "@/components/avatar-choices";
import { eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth-session";
import { getDb } from "@/lib/db";
import { passkeys as passkeysTable } from "@/lib/db/schema";
import {
  PasskeyManager,
  type PasskeyRow,
} from "@/components/auth/passkey-manager";

export const metadata = {
  title: "Settings · teag.me",
};

export default async function SettingsPage() {
  const user = await requireUser();
  const db = getDb();

  const rows = await db
    .select({
      id: passkeysTable.id,
      name: passkeysTable.name,
      deviceType: passkeysTable.deviceType,
      createdAt: passkeysTable.createdAt,
    })
    .from(passkeysTable)
    .where(eq(passkeysTable.userId, user.id));

  return (
    <div className="full-bleed py-8 sm:py-12">
      <div className="mb-10">
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Settings
        </h1>
        <p className="mt-2 text-muted-foreground">
          Manage your account photo and sign-in options.
        </p>
      </div>

      <div className="max-w-2xl">
        <AvatarSettings image={user.image} fallback={defaultPortrait(user.id)} />
        <PasskeyManager passkeys={rows as PasskeyRow[]} />
      </div>
    </div>
  );
}
