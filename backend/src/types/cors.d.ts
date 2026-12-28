// cors ships no types. This covers the only form the app uses.
declare module "cors" {
  import { RequestHandler } from "express";

  const cors: (options: { origin: string; credentials: boolean }) => RequestHandler;
  export default cors;
}
