// Non-Android builds have no challenge or notification integration.
export async function initializeChallenge() {}
export function challengeDay() { return 0; }
export function ChallengeScreen(_props: { onBack: () => void }) { return null; }
