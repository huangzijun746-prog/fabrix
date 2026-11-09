import 'hono';

declare module 'hono' {
  interface ContextVariableMap {
    message: string;
  }
  interface Context {
    resOk: <T>(data: JSON | T, message?: string) => Response;
  }
}