const Module = require("module");

process.env.DATABASE_URL ??= "prisma://127.0.0.1/?api_key=test";

const originalLoad = Module._load;
Module._load = function load(request, parent, isMain) {
  if (request === "server-only") {
    return {};
  }

  return originalLoad.apply(this, arguments);
};
