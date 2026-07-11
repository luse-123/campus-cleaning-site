const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const QRCode = require("qrcode");

const PORT = Number(process.env.PORT || 3000);
const ADMIN_USER = process.env.ADMIN_USER || "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123";
const SESSION_SECRET = process.env.SESSION_SECRET || "change-this-secret-before-deploy";

const rootDir = __dirname;
const publicDir = path.join(rootDir, "public");
const seedDataDir = path.join(rootDir, "data");
const dataDir = process.env.DATA_DIR || seedDataDir;
const uploadDir = process.env.UPLOAD_DIR || path.join(dataDir, "uploads");
const siteFile = path.join(dataDir, "site.json");
const statsFile = path.join(dataDir, "stats.json");

const sessions = new Map();

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".webp": "image/webp"
};

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    return fallback;
  }
}

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
}

function ensureRuntimeData() {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(uploadDir, { recursive: true });
  for (const fileName of ["site.json", "stats.json"]) {
    const target = path.join(dataDir, fileName);
    const seed = path.join(seedDataDir, fileName);
    if (!fs.existsSync(target) && fs.existsSync(seed)) {
      fs.copyFileSync(seed, target);
    }
  }
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(data));
}

function sendText(res, status, text) {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(text);
}

function parseCookies(req) {
  return Object.fromEntries(
    (req.headers.cookie || "").split(";").filter(Boolean).map((item) => {
      const index = item.indexOf("=");
      if (index < 0) return [decodeURIComponent(item.trim()), ""];
      return [
        decodeURIComponent(item.slice(0, index).trim()),
        decodeURIComponent(item.slice(index + 1).trim())
      ];
    })
  );
}

function sign(value) {
  return crypto.createHmac("sha256", SESSION_SECRET).update(value).digest("hex");
}

function createSession() {
  const id = crypto.randomBytes(24).toString("hex");
  sessions.set(id, { createdAt: Date.now() });
  return `${id}.${sign(id)}`;
}

function getSession(req) {
  const token = parseCookies(req).admin_session;
  if (!token) return null;
  const [id, signature] = token.split(".");
  if (!id || signature !== sign(id)) return null;
  return sessions.get(id) ? id : null;
}

function requireAdmin(req, res) {
  if (getSession(req)) return true;
  sendJson(res, 401, { ok: false, message: "未登录" });
  return false;
}

function readBody(req, maxSize = 6 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > maxSize) {
        req.destroy();
        reject(new Error("请求内容过大"));
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function defaultStats() {
  return { totalVisits: 0, contactClicks: 0, wechatCopyClicks: 0, qrPageViews: 0, daily: {} };
}

function ensureDay(stats) {
  const key = todayKey();
  stats.daily = stats.daily || {};
  stats.daily[key] = {
    visits: 0,
    contactClicks: 0,
    wechatCopyClicks: 0,
    qrPageViews: 0,
    ...(stats.daily[key] || {})
  };
  return key;
}

function recordStat(type) {
  const stats = readJson(statsFile, defaultStats());
  const key = ensureDay(stats);
  if (type === "visit") {
    stats.totalVisits = (stats.totalVisits || 0) + 1;
    stats.daily[key].visits += 1;
  }
  if (type === "contact") {
    stats.contactClicks = (stats.contactClicks || 0) + 1;
    stats.daily[key].contactClicks += 1;
  }
  if (type === "copy") {
    stats.wechatCopyClicks = (stats.wechatCopyClicks || 0) + 1;
    stats.daily[key].wechatCopyClicks += 1;
  }
  if (type === "qrPage") {
    stats.qrPageViews = (stats.qrPageViews || 0) + 1;
    stats.daily[key].qrPageViews += 1;
  }
  writeJson(statsFile, stats);
}

function safePublicPath(urlPath) {
  const cleanPath = decodeURIComponent(urlPath.split("?")[0]);
  const filePath = cleanPath === "/" ? "/index.html" : cleanPath;
  const resolved = path.join(publicDir, filePath);
  if (!resolved.startsWith(publicDir)) return null;
  return resolved;
}

function safeUploadPath(urlPath) {
  const cleanPath = decodeURIComponent(urlPath.split("?")[0]).replace(/^\/uploads\//, "");
  const resolved = path.join(uploadDir, cleanPath);
  if (!resolved.startsWith(uploadDir)) return null;
  return resolved;
}

function getPublicUrl() {
  const site = readJson(siteFile, {});
  return String(site.deploy?.publicUrl || "").trim();
}

function validatePublicUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch (error) {
    return "请先在内容配置里填写有效的正式前台网址";
  }
  const host = parsed.hostname.toLowerCase();
  if (host === "localhost" || host === "127.0.0.1" || host === "::1") {
    return "二维码不能指向 localhost，请填写公网 HTTPS 域名";
  }
  if (!["https:", "http:"].includes(parsed.protocol)) {
    return "正式网址必须以 http:// 或 https:// 开头";
  }
  return "";
}

async function sendQrPng(res, url, asAttachment = false) {
  const error = validatePublicUrl(url);
  if (error) return sendJson(res, 400, { ok: false, message: error });
  const buffer = await QRCode.toBuffer(url, {
    type: "png",
    width: 1200,
    margin: 2,
    errorCorrectionLevel: "H",
    color: { dark: "#111111", light: "#ffffff" }
  });
  res.writeHead(200, {
    "Content-Type": "image/png",
    "Cache-Control": "no-store",
    ...(asAttachment ? { "Content-Disposition": "attachment; filename=\"campus-cleaning-qrcode.png\"" } : {})
  });
  res.end(buffer);
}

async function saveWechatQr(payload) {
  const match = String(payload.dataUrl || "").match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/);
  if (!match) throw new Error("请上传 png、jpg 或 webp 图片");
  const ext = match[1].includes("png") ? "png" : match[1].includes("webp") ? "webp" : "jpg";
  fs.mkdirSync(uploadDir, { recursive: true });
  const fileName = `wechat-qr-${Date.now()}.${ext}`;
  const filePath = path.join(uploadDir, fileName);
  fs.writeFileSync(filePath, Buffer.from(match[2], "base64"));
  return `/uploads/${fileName}`;
}

async function saveNamedImage(payload, prefix) {
  const match = String(payload.dataUrl || "").match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/);
  if (!match) throw new Error("请上传 png、jpg 或 webp 图片");
  const ext = match[1].includes("png") ? "png" : match[1].includes("webp") ? "webp" : "jpg";
  fs.mkdirSync(uploadDir, { recursive: true });
  const fileName = `${prefix}-${Date.now()}.${ext}`;
  const filePath = path.join(uploadDir, fileName);
  fs.writeFileSync(filePath, Buffer.from(match[2], "base64"));
  return `/uploads/${fileName}`;
}

async function handleApi(req, res, pathname) {
  if (req.method === "GET" && pathname === "/api/site") {
    return sendJson(res, 200, readJson(siteFile, {}));
  }

  if (req.method === "POST" && pathname === "/api/track/visit") {
    recordStat("visit");
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === "POST" && pathname === "/api/track/contact") {
    recordStat("contact");
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === "POST" && pathname === "/api/track/copy") {
    recordStat("copy");
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === "POST" && pathname === "/api/admin/login") {
    const payload = JSON.parse(await readBody(req) || "{}");
    if (payload.username === ADMIN_USER && payload.password === ADMIN_PASSWORD) {
      const token = createSession();
      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Set-Cookie": `admin_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/`
      });
      return res.end(JSON.stringify({ ok: true }));
    }
    return sendJson(res, 403, { ok: false, message: "账号或密码不正确" });
  }

  if (req.method === "POST" && pathname === "/api/admin/logout") {
    const token = parseCookies(req).admin_session;
    if (token) sessions.delete(token.split(".")[0]);
    res.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Set-Cookie": "admin_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0"
    });
    return res.end(JSON.stringify({ ok: true }));
  }

  if (req.method === "GET" && pathname === "/api/admin/site") {
    if (!requireAdmin(req, res)) return;
    return sendJson(res, 200, readJson(siteFile, {}));
  }

  if (req.method === "PUT" && pathname === "/api/admin/site") {
    if (!requireAdmin(req, res)) return;
    const payload = JSON.parse(await readBody(req) || "{}");
    writeJson(siteFile, payload);
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === "POST" && pathname === "/api/admin/upload/wechat-qr") {
    if (!requireAdmin(req, res)) return;
    const payload = JSON.parse(await readBody(req) || "{}");
    const url = await saveWechatQr(payload);
    return sendJson(res, 200, { ok: true, url });
  }

  if (req.method === "POST" && pathname === "/api/admin/upload/compare-before") {
    if (!requireAdmin(req, res)) return;
    const payload = JSON.parse(await readBody(req) || "{}");
    const url = await saveNamedImage(payload, "compare-before");
    return sendJson(res, 200, { ok: true, url });
  }

  if (req.method === "POST" && pathname === "/api/admin/upload/compare-after") {
    if (!requireAdmin(req, res)) return;
    const payload = JSON.parse(await readBody(req) || "{}");
    const url = await saveNamedImage(payload, "compare-after");
    return sendJson(res, 200, { ok: true, url });
  }

  if (req.method === "GET" && pathname === "/api/admin/stats") {
    if (!requireAdmin(req, res)) return;
    return sendJson(res, 200, readJson(statsFile, defaultStats()));
  }

  if (req.method === "GET" && pathname === "/api/admin/qrcode") {
    if (!requireAdmin(req, res)) return;
    recordStat("qrPage");
    const publicUrl = getPublicUrl();
    const error = validatePublicUrl(publicUrl);
    if (error) return sendJson(res, 400, { ok: false, publicUrl, message: error });
    const dataUrl = await QRCode.toDataURL(publicUrl, {
      width: 720,
      margin: 2,
      errorCorrectionLevel: "H"
    });
    return sendJson(res, 200, { ok: true, publicUrl, dataUrl });
  }

  if (req.method === "GET" && pathname === "/api/admin/qrcode.png") {
    if (!requireAdmin(req, res)) return;
    return sendQrPng(res, getPublicUrl(), true);
  }

  return sendJson(res, 404, { ok: false, message: "接口不存在" });
}

function serveStatic(req, res, pathname) {
  const target = pathname === "/admin"
    ? path.join(publicDir, "admin.html")
    : pathname.startsWith("/uploads/")
      ? safeUploadPath(req.url)
      : safePublicPath(req.url);
  if (!target || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
    return sendText(res, 404, "Not found");
  }

  const ext = path.extname(target).toLowerCase();
  res.writeHead(200, {
    "Content-Type": mimeTypes[ext] || "application/octet-stream",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": ext === ".html" ? "no-store" : "public, max-age=3600"
  });
  fs.createReadStream(target).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, `http://${req.headers.host}`);
    if (pathname.startsWith("/api/")) {
      await handleApi(req, res, pathname);
      return;
    }
    serveStatic(req, res, pathname);
  } catch (error) {
    sendJson(res, 500, { ok: false, message: error.message || "服务器错误" });
  }
});

ensureRuntimeData();

server.listen(PORT, () => {
  console.log(`Campus cleaning site running at http://localhost:${PORT}`);
  console.log(`Admin: http://localhost:${PORT}/admin`);
});
