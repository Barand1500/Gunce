import { toNextJsHandler } from "better-auth/next-js";
import { auth, authReady } from "@/server/auth/auth";

/** Better Auth uç noktaları: /api/auth/* (giriş, çıkış, oturum, kodlar…) */
const handlers = toNextJsHandler(auth);

const wrap =
  (fn: (r: Request) => Promise<Response>) =>
  async (request: Request) => {
    await authReady();
    return fn(request);
  };

export const GET = wrap(handlers.GET);
export const POST = wrap(handlers.POST);
