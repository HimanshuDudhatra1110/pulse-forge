// cookie-parser ships no types. This covers the only form the app uses.
declare module "cookie-parser" {
  import { RequestHandler } from "express";

  const cookieParser: () => RequestHandler;
  export default cookieParser;
}
