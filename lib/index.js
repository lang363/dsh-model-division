import { registerRoutes } from "./routes.js";
import { registerTools } from "./tools.js";

export const name = "dsh-model-division";
const VERSION = "0.5.1";

export function apply(ctx) {
  ctx.inject(["webServer"], (scope) => {
    registerRoutes(scope, name);
  });
  ctx.inject(["tools"], (scope) => {
    registerTools(scope, name);
  });
}

export { VERSION };
