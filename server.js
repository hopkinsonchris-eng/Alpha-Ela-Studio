// ============================================================================
//  ALPHA ELA — Scenario Studio backend
//  Zero external dependencies (Node built-ins only) so it runs anywhere with
//  `node server.js`. Persistence is a JSON file; swap for Postgres in prod
//  (see db.js — the storage interface is isolated for exactly that).
//
//  Endpoints:
//    POST /api/login            {email, password}            -> {token, user}
//    GET  /api/scenarios        (auth)                        -> [{id,name,owner,...}]
//    POST /api/scenarios        (auth) {name, state, shared}  -> {id,...}
//    GET  /api/scenarios/:id    (auth)                        -> {id, state, ...}
//    PUT  /api/scenarios/:id    (auth) {name?, state?, shared?}
//    DELETE /api/scenarios/:id  (auth)
//    GET  /api/me               (auth)                        -> {user}
//  Static: everything else serves from ./public  (the web app)
// ============================================================================
const http = require("http");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const db = require("./db");

const PORT = process.env.PORT || 8080;
const PUBLIC = __dirname;                 // flat layout: front-end files sit beside server.js
const SECRET = process.env.ELA_SECRET || "dev-secret-change-me";
if (SECRET === "dev-secret-change-me" && process.env.NODE_ENV === "production")
  console.warn("WARNING: ELA_SECRET not set — set it in your host's environment variables before real use.");

// only these files are servable to the browser; server source is never exposed
const SERVABLE = new Set(["index.html","engine.js","econ.js","field_econ.js","api.js","app.js"]);

// ---- tiny signed-token helper (HMAC; stateless sessions) -------------------
function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", SECRET).update(body).digest("base64url");
  return body + "." + sig;
}
function verify(token) {
  if (!token || !token.includes(".")) return null;
  const [body, sig] = token.split(".");
  const expect = crypto.createHmac("sha256", SECRET).update(body).digest("base64url");
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return null;
  try { const p = JSON.parse(Buffer.from(body, "base64url").toString()); 
        if (p.exp && Date.now() > p.exp) return null; return p; } catch { return null; }
}
function hashPw(pw, salt) { return crypto.scryptSync(pw, salt, 32).toString("hex"); }

// ---- helpers ---------------------------------------------------------------
function send(res, code, obj) { const s = JSON.stringify(obj); res.writeHead(code, {"Content-Type":"application/json","Content-Length":Buffer.byteLength(s)}); res.end(s); }
function body(req) { return new Promise((resolve)=>{ let d=""; req.on("data",c=>d+=c); req.on("end",()=>{ try{resolve(d?JSON.parse(d):{});}catch{resolve({});} }); }); }
function auth(req) { const h=req.headers.authorization||""; const t=h.replace(/^Bearer /,""); return verify(t); }

const MIME = {".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".ico":"image/x-icon"};
function serveStatic(req, res) {
  let rel = decodeURIComponent(req.url.split("?")[0]);
  if (rel === "/") rel = "/index.html";
  const base = path.basename(rel);
  if (!SERVABLE.has(base)) { res.writeHead(404); return res.end("Not found"); }
  const fp = path.join(PUBLIC, base);
  if (!fs.existsSync(fp)) { res.writeHead(404); return res.end("Not found"); }
  res.writeHead(200, {"Content-Type": MIME[path.extname(fp)] || "application/octet-stream"});
  fs.createReadStream(fp).pipe(res);
}

// ---- routes ----------------------------------------------------------------
const server = http.createServer(async (req, res) => {
  const url = req.url.split("?")[0];

  // CORS for separated front-end hosting (optional)
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }

  if (!url.startsWith("/api/")) return serveStatic(req, res);

  // --- login
  if (url === "/api/login" && req.method === "POST") {
    const { email, password } = await body(req);
    const u = db.userByEmail(email);
    if (!u || u.pw !== hashPw(password, u.salt)) return send(res, 401, { error: "Invalid credentials" });
    const token = sign({ uid: u.id, email: u.email, role: u.role, exp: Date.now() + 12*3600*1000 });
    return send(res, 200, { token, user: { id: u.id, email: u.email, role: u.role, name: u.name } });
  }

  // --- everything below requires auth
  const me = auth(req);
  if (!me) return send(res, 401, { error: "Unauthorized" });

  if (url === "/api/me") return send(res, 200, { user: me });

  // --- scenarios collection
  if (url === "/api/scenarios" && req.method === "GET") {
    // partners (role=partner) see shared + own; team/admin see all
    const all = db.listScenarios();
    const visible = me.role === "partner"
      ? all.filter(s => s.shared || s.owner === me.uid)
      : all;
    return send(res, 200, visible.map(s => ({ id:s.id, name:s.name, owner:s.owner, ownerEmail:s.ownerEmail, shared:s.shared, updated:s.updated })));
  }
  if (url === "/api/scenarios" && req.method === "POST") {
    const { name, state, shared } = await body(req);
    if (!name || !state) return send(res, 400, { error: "name and state required" });
    const canShare = me.role !== "partner";
    const s = db.createScenario({ name, state, shared: canShare ? !!shared : false, owner: me.uid, ownerEmail: me.email });
    return send(res, 201, s);
  }

  // --- single scenario  /api/scenarios/:id
  const m = url.match(/^\/api\/scenarios\/([\w-]+)$/);
  if (m) {
    const id = m[1]; const s = db.getScenario(id);
    if (!s) return send(res, 404, { error: "Not found" });
    const canSee = me.role !== "partner" || s.shared || s.owner === me.uid;
    if (!canSee) return send(res, 403, { error: "Forbidden" });
    if (req.method === "GET") return send(res, 200, s);
    const canEdit = s.owner === me.uid || me.role === "admin";
    if (req.method === "PUT") {
      if (!canEdit) return send(res, 403, { error: "Read-only for this user" });
      const patch = await body(req);
      if (patch.shared !== undefined && me.role === "partner") delete patch.shared;
      return send(res, 200, db.updateScenario(id, patch));
    }
    if (req.method === "DELETE") {
      if (!canEdit) return send(res, 403, { error: "Read-only for this user" });
      db.deleteScenario(id); return send(res, 200, { ok: true });
    }
  }
  send(res, 404, { error: "No such route" });
});

server.listen(PORT, () => console.log(`Alpha ELA Scenario Studio on http://localhost:${PORT}`));
module.exports = server;
