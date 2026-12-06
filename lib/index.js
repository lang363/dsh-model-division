import { registerRoutes } from "./routes.js";
import { registerTools } from "./tools.js";

export const name = "dsh-model-division";
const VERSION = "0.8.1";

export function apply(ctx) {
  ctx.inject(["webServer"], (scope) => {
    registerRoutes(scope, name, VERSION);
  });
  ctx.inject(["tools"], (scope) => {
    registerTools(scope, name);
  });
}

export { VERSION };
