import { measureApi } from "@/lib/api-performance";
import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";

const { GET: handleGET, POST: handlePOST } = toNextJsHandler(auth);

export const GET = measureApi("GET", "/api/auth/[...all]", handleGET);
export const POST = measureApi("POST", "/api/auth/[...all]", handlePOST);
