/**
 * Déclarations minimales pour express 5 (pas de @types/express installé).
 * Couvre uniquement ce dont les tests de server/ ont besoin.
 */
declare module "express" {
  interface Request {
    method: string;
    path: string;
    originalUrl: string;
    headers: Record<string, string | undefined>;
  }
  interface Response {
    statusCode: number;
    status(code: number): Response;
    set(field: string, value: string): Response;
    setHeader(name: string, value: string): void;
    getHeader(name: string): string | string[] | number | undefined;
    send(body: unknown): Response;
    end(chunk?: unknown, encoding?: unknown, cb?: unknown): Response;
    write(chunk: unknown, encoding?: unknown, cb?: unknown): boolean;
  }
  interface Express {
    use(...args: unknown[]): Express;
    get(path: unknown, ...handlers: unknown[]): Express;
    disable(setting: string): Express;
    listen(port: unknown, hostname?: string, cb?: () => void): import("node:http").Server;
  }
  type RequestHandler = (req: Request, res: Response, next: () => void) => void | Promise<void>;
  function express(): Express;
  export = express;
}
