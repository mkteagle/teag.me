import { after } from "next/server";
import { reportPerformance } from "./server-analytics";

export function measureApi<Args extends unknown[], Result extends Response>(
  method: string, route: string, handler: (...args: Args) => Promise<Result>,
) {
  return async (...args: Args) => {
    const start = performance.now();
    let status = 500;
    try {
      const response = await handler(...args);
      status = response.status;
      return response;
    } finally {
      const value = Math.round(performance.now() - start);
      after(() => reportPerformance({ route, method, status, metric: "api_ms", value }));
    }
  };
}
