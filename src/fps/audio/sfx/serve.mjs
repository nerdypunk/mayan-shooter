import { createServer } from "vite";
import { resolve } from "node:path";

const root = import.meta.dirname;
const app = await createServer({
  root, configFile: false,
  server: {
    host: "0.0.0.0", port: 4175, strictPort: true, allowedHosts: true,
    fs: { allow: [resolve(root, "..")] },
  },
});
await app.listen();
app.printUrls();
