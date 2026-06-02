// ============================================================================
//  ALPHA ELA — storage layer
//  JSON-file implementation behind a small interface. To move to Postgres,
//  reimplement these same functions against a `pg` client — nothing else in
//  server.js changes. Functions: userByEmail, listScenarios, getScenario,
//  createScenario, updateScenario, deleteScenario.
// ============================================================================
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const DATA = path.join(__dirname, "data.json");

function load() {
  if (!fs.existsSync(DATA)) {
    // Seed users. Credentials come from environment variables when set (set these
    // in your host's dashboard); otherwise fall back to demo values for local use.
    const adminEmail = (process.env.ELA_ADMIN_EMAIL    || "team@alpha-ela.com").toLowerCase();
    const adminPw    =  process.env.ELA_ADMIN_PASSWORD || "alpha2026";
    const partEmail  = (process.env.ELA_PARTNER_EMAIL  || "partner@trafigura.com").toLowerCase();
    const partPw     =  process.env.ELA_PARTNER_PASSWORD || "partner2026";
    const salt  = crypto.randomBytes(8).toString("hex");
    const salt2 = crypto.randomBytes(8).toString("hex");
    const seed = {
      users: [
        { id:"u_team",    email:adminEmail, name:"Alpha Team", role:"admin",
          salt,  pw: crypto.scryptSync(adminPw, salt, 32).toString("hex") },
        { id:"u_partner", email:partEmail,  name:"Partner",    role:"partner",
          salt: salt2, pw: crypto.scryptSync(partPw, salt2, 32).toString("hex") },
      ],
      scenarios: [],
    };
    fs.writeFileSync(DATA, JSON.stringify(seed, null, 2));
  }
  return JSON.parse(fs.readFileSync(DATA, "utf8"));
}
function save(d) { fs.writeFileSync(DATA, JSON.stringify(d, null, 2)); }

function userByEmail(email) { return load().users.find(u => u.email === (email||"").toLowerCase().trim()); }

function listScenarios() { return load().scenarios; }
function getScenario(id) { return load().scenarios.find(s => s.id === id) || null; }
function createScenario({ name, state, shared, owner, ownerEmail }) {
  const d = load();
  const s = { id: "s_" + crypto.randomBytes(6).toString("hex"), name, state, shared: !!shared,
              owner, ownerEmail, created: Date.now(), updated: Date.now() };
  d.scenarios.push(s); save(d); return s;
}
function updateScenario(id, patch) {
  const d = load(); const s = d.scenarios.find(x => x.id === id); if (!s) return null;
  if (patch.name !== undefined) s.name = patch.name;
  if (patch.state !== undefined) s.state = patch.state;
  if (patch.shared !== undefined) s.shared = !!patch.shared;
  s.updated = Date.now(); save(d); return s;
}
function deleteScenario(id) { const d = load(); d.scenarios = d.scenarios.filter(s => s.id !== id); save(d); }

module.exports = { userByEmail, listScenarios, getScenario, createScenario, updateScenario, deleteScenario };
