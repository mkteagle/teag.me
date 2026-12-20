import { sql } from "drizzle-orm";
import { linkPageEvents, scans } from "./schema";

// Match named crawlers and preview clients, never ordinary social in-app browsers.
// Historical records can predate device parsing or have no user agent at all.
const agentPattern = "(^|[^a-z0-9_])(facebookexternalhit|facebookcatalog|LinkedInBot|Twitterbot|Slackbot|Discordbot|TelegramBot|Googlebot|bingbot|meta-externalagent|meta-externalfetcher|Applebot|Pinterestbot|GPTBot|ChatGPT-User|ClaudeBot|Amazonbot|Bytespider|DuckDuckBot|SkypeUriPreview|curl|wget)([^a-z0-9_]|$)";

function automated(event: typeof scans | typeof linkPageEvents) {
  return sql<boolean>`(coalesce(${event.device}, '') in ('Bot', 'Command line')
    or coalesce(${event.userAgent}, '') ~* ${agentPattern})`;
}

export const automatedCode = automated(scans);
export const automatedPage = automated(linkPageEvents);
export const regularCode = sql`not ${automatedCode}`;
export const regularPage = sql`not ${automatedPage}`;
