export const limits = { title: 60, body: 140, question: 240, answer: 180 };
export type Challenge = Record<keyof typeof limits, string>;

export function parseChallenge(value: unknown): Challenge | null {
  if (!value || typeof value !== "object") return null;
  const result = {} as Challenge;
  for (const field of Object.keys(limits) as (keyof Challenge)[]) {
    const text = (value as Record<string, unknown>)[field];
    if (typeof text !== "string" || !text.trim() || text.length > limits[field] ||
        /[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(text)) return null;
    result[field] = text.trim();
  }
  return result;
}
