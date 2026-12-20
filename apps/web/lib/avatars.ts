const descriptions = [
  "Curly updo and ivory blazer",
  "Wavy brown hair and beard",
  "Black bob and rust shirt",
  "Silver hair and round glasses",
  "Silver pixie cut and black turtleneck",
  "Shaved head and olive jacket",
  "Dark waves and gold hoops",
  "Black frames and charcoal sweater",
  "Slate headscarf",
  "Dark curls and mustache",
  "Auburn hair and freckles",
  "Gray beard and rectangular glasses",
];

export const portraits = descriptions.map((description, index) => {
  const number = String(index + 1).padStart(2, "0");
  return {
    label: `Portrait ${number} · ${description}`,
    path: `/avatars/portrait-${number}.webp`,
  };
});

export function signupAvatar(preference: unknown, providerPhoto?: string | null) {
  const women = [1, 3, 5, 7, 9, 11];
  const men = [2, 4, 6, 8, 10, 12];
  const choices = preference === "woman" ? women : preference === "man" ? men : null;
  if (!choices && providerPhoto) return providerPhoto;
  const pool = choices ? choices.map(number => portraits[number - 1]) : portraits;
  return pool[Math.floor(Math.random() * pool.length)].path;
}

// Keep accounts without a saved photo consistent across sessions and devices.
export function defaultPortrait(userId: string) {
  let hash = 0;
  for (const char of userId) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return portraits[hash % portraits.length].path;
}
