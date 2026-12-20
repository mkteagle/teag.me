"use client";

import { useState } from "react";
import { UserRound } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { portraits } from "@/lib/avatars";
import { imageData } from "@/lib/image-data";
import { Button } from "@/components/ui/button";

type Photo = { image?: string | null };

export function AccountAvatar({ image }: Photo) {
  const [failed, setFailed] = useState<string>();
  const usable = image && image !== failed && (/^https:\/\//i.test(image) ||
    /^data:image\/(webp|png|jpeg);base64,/.test(image) || portraits.some(({ path }) => path === image));
  return usable ? (
    <img src={image} alt="" referrerPolicy="no-referrer" onError={() => setFailed(image)}
      className="size-9 rounded-full object-cover" />
  ) : (
    <span className="grid size-9 place-items-center rounded-full bg-muted"><UserRound aria-hidden="true" className="size-5" /></span>
  );
}

export function AvatarChoices({ onSelect, selected, disabled }: {
  onSelect: (path: string) => Promise<void>;
  selected?: string | null;
  disabled?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  return <div className="col-span-full">
    <div className="grid max-w-md grid-cols-[repeat(auto-fit,minmax(44px,1fr))] gap-3">
      {portraits.map(({ path, label }) => (
        <button key={path} type="button" title={label} aria-label={label}
          aria-pressed={selected === undefined ? undefined : selected === path}
          disabled={disabled || busy}
          className="aspect-square w-full max-w-16 rounded-full ring-offset-2 hover:ring-2 focus-visible:ring-2 aria-pressed:ring-2"
          onClick={async () => {
            setBusy(true);
            setError(false);
            try { await onSelect(path); }
            catch { setError(true); }
            finally { setBusy(false); }
          }}>
          <img src={path} alt="" className="size-full rounded-full" />
        </button>
      ))}
    </div>
    {error && <p role="alert">Couldn’t load this avatar. Try again.</p>}
  </div>;
}

export function AvatarSettings({ image }: Photo) {
  const [photo, setPhoto] = useState(image ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return <section className="mb-10 space-y-5" aria-labelledby="avatar-heading">
    <div className="flex items-center gap-3">
      <AccountAvatar image={photo} />
      <h2 id="avatar-heading" className="text-xl font-semibold">Account avatar</h2>
    </div>
    <p className="text-sm text-muted-foreground">Choose a portrait or upload a photo for your account menu. Your public link pages keep their own avatars.</p>
    <AvatarChoices selected={photo} disabled={busy} onSelect={async (path) => {
      setPhoto(path);
      setError("");
    }} />
    <label className="block text-sm font-medium">Upload a photo
      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy}
        className="mt-2 block w-full text-sm file:mr-3 file:rounded-lg file:bg-muted file:px-3 file:py-2"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          setBusy(true);
          setError("");
          try { setPhoto(await imageData(file, 192)); }
          catch { setError("Choose a JPEG, PNG, or WebP photo under 15 MB."); }
          finally { setBusy(false); }
        }} />
    </label>
    <div className="flex gap-2">
      <Button disabled={busy || photo === (image ?? null)} onClick={async () => {
        setBusy(true);
        setError("");
        try {
          const result = await authClient.updateUser({ image: photo });
          if (result.error) throw new Error();
          window.location.reload();
        } catch {
          setError("Couldn’t save your avatar. Try again.");
          setBusy(false);
        }
      }}>Save avatar</Button>
      {photo && <Button variant="ghost" disabled={busy} onClick={() => setPhoto(null)}>Remove</Button>}
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </section>;
}
