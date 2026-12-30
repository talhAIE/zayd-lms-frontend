const { createRequire } = require("node:module");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { createHash, randomBytes, scryptSync, timingSafeEqual } = require("node:crypto");
const { readFileSync, readdirSync } = require("node:fs");

// Local-only Super Admin fixture. Supply a password through ZAYD_SHOWCASE_PASSWORD,
// or a salt:scrypt-digest verifier through ZAYD_SHOWCASE_VERIFIER.
const root = path.resolve(__dirname, "..");
const projectRequire = createRequire(path.join(root, "package.json"));
const port = Number(process.env.ZAYD_SHOWCASE_PORT || 5173);
const host = "127.0.0.1";
const user = {
  id: "local-showcase-admin", username: "super.admin.zayd", role: "zayd_super_admin",
  name: "Showcase Super Admin", firstName: "Showcase", lastName: "Super Admin",
  region: "ROW", schoolCategory: "",
};
const schools = [
  ["forqan", "Al-Forqan Private School"], ["hamra", "Al-Hamra School"],
  ["fayhaa", "Fayhaa"], ["khalidiya", "Khalidiya 2"],
].map(([id, name]) => ({ id, name, curriculum: "" }));
const actor = {
  ...user, displayName: user.name, program: "zayd", scope: "super",
  schoolId: schools[0].id, schoolName: schools[0].name,
};
const configuredPassword = process.env.ZAYD_SHOWCASE_PASSWORD;
const generatedSalt = randomBytes(16).toString("hex");
const verifier = process.env.ZAYD_SHOWCASE_VERIFIER || (configuredPassword
  ? generatedSalt + ":" + scryptSync(configuredPassword, generatedSalt, 32).toString("hex")
  : "");
delete process.env.ZAYD_SHOWCASE_PASSWORD;
delete process.env.ZAYD_SHOWCASE_VERIFIER;
const [salt, digest] = verifier.split(":");
if (!salt || !/^[0-9a-f]{64}$/.test(digest || "")) throw new Error("A local login verifier is required");
const expected = Buffer.from(digest, "hex");
const sessions = new Set();
const sourceRoot = process.env.ZAYD_SHOWCASE_SOURCE_DIR || path.join(process.env.USERPROFILE || process.env.HOME, "Downloads", "dashboard details");
const manifest = require(path.join(root, "src/pages/admin/showcase/prepared-data.json"));
const authorizedFiles = new Map(manifest.map((workbook) => [workbook.sha256, workbook]));
const sources = new Map();
const reports = new Map();
for (const entry of readdirSync(sourceRoot, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const filename = path.join(entry.parentPath, entry.name);
  if (/\.xlsx$/i.test(entry.name)) {
    const digest = createHash("sha256").update(readFileSync(filename)).digest("hex");
    if (authorizedFiles.has(digest)) sources.set(digest, filename);
  } else if (/\.html$/i.test(entry.name)) {
    const grade = entry.name.match(/Grade[ -](1|2)A/i)?.[1];
    if (entry.name.startsWith("Al-Hamra -")) reports.set("hamra-english", filename);
    if (grade) reports.set("forqan-" + (/Math/i.test(entry.name) ? "math" : "english") + "-" + grade, filename);
  }
}

function reply(response, status, body) {
  response.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  response.end(JSON.stringify(body));
}

const demoApi = {
  name: "local-showcase-demo-api",
  configureServer(server) {
    server.middlewares.use("/api/v1", async (request, response) => {
      if (request.socket.remoteAddress !== host || request.headers.host !== host + ":" + port) {
        return reply(response, 403, { message: "Local showcase only." });
      }
      const url = new URL(request.url, "http://" + host);
      const method = request.method;
      if (method === "POST" && url.pathname === "/auth/login") {
        if (request.headers.origin && request.headers.origin !== "http://" + host + ":" + port) {
          return reply(response, 403, { message: "Local showcase only." });
        }
        try {
          let body = "";
          for await (const chunk of request) {
            body += chunk;
            if (body.length > 4096) return reply(response, 413, { message: "Request too large." });
          }
          const credentials = JSON.parse(body);
          if (credentials.username === user.username && typeof credentials.password === "string" &&
              timingSafeEqual(scryptSync(credentials.password, salt, expected.length), expected)) {
            const token = randomBytes(24).toString("hex");
            sessions.add(token);
            return reply(response, 200, { status: "success", user, accessToken: token, refreshToken: token });
          }
          return reply(response, 401, { message: "Incorrect username or password." });
        } catch {
          return reply(response, 400, { message: "Invalid request." });
        }
      }
      const token = request.headers.authorization?.match(/^Bearer ([a-f0-9]{48})$/)?.[1];
      if (!sessions.has(token)) {
        return reply(response, 401, { message: "Sign in to the local showcase." });
      }
      const source = url.pathname.match(/^\/showcase\/source\/([0-9a-f]{64})\/(workbook|report)$/);
      if (method === "GET" && source) {
        const [, digest, kind] = source;
        const workbook = authorizedFiles.get(digest);
        const key = workbook && workbook.school + "-" + workbook.subject;
        const filename = kind === "workbook" ? sources.get(digest) : reports.get(key + "-" + workbook?.grade) ?? reports.get(key);
        if (!filename) return reply(response, 404, { message: "Prepared source unavailable." });
        response.writeHead(200, {
          "Content-Type": kind === "workbook" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "text/plain; charset=utf-8",
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        });
        return response.end(readFileSync(filename));
      }
      if (method === "GET" && url.pathname === "/auth/me") return reply(response, 200, { user });
      if (method === "POST" && url.pathname === "/auth/logout") {
        sessions.delete(token);
        return reply(response, 200, { status: "success" });
      }
      if (method === "GET" && url.pathname === "/admin/filters") {
        return reply(response, 200, { data: { actor, schools, grades: ["1","2","3"], classes: [] } });
      }
      if (method === "GET" && url.pathname === "/admin/dashboard") {
        return reply(response, 200, { data: {
          actor, students: [], summary: { totalStudents: 0, activeStudents: 0, inactiveStudents: 0, schools: schools.length },
          pagination: { page: 1, limit: 25, total: 0, totalPages: 1 },
        } });
      }
      return reply(response, 404, { message: "This endpoint is outside the local showcase." });
    });
  },
};

async function main() {
  process.chdir(root);
  process.env.VITE_API_BASE_URL = "";
  process.env.VITE_SOCKET_URL = "";
  const { createServer } = await import(pathToFileURL(projectRequire.resolve("vite/package.json")).href.replace(/package\.json$/, "dist/node/index.js"));
  const server = await createServer({
    root, configFile: path.join(root, "vite.config.ts"),
    plugins: [demoApi], server: { host, port, strictPort: true },
  });
  await server.listen();
  console.log("Local demo login: http://" + host + ":" + port + "/admin/login");
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
