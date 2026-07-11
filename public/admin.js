const $ = (selector, root = document) => root.querySelector(selector);

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 1800);
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "请求失败");
  return data;
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function getEditorSite() {
  return JSON.parse($("#siteEditor").value || "{}");
}

function setEditorSite(site) {
  $("#siteEditor").value = JSON.stringify(site, null, 2);
  updateDeployText(site);
}

function showDashboard() {
  $("#loginView").classList.add("hidden");
  $("#dashboardView").classList.remove("hidden");
}

function showLogin() {
  $("#loginView").classList.remove("hidden");
  $("#dashboardView").classList.add("hidden");
}

function updateDeployText(site) {
  const publicUrl = site.deploy?.publicUrl || "未配置";
  const adminPath = site.deploy?.adminPath || "/admin";
  $("#publicUrlText").textContent = publicUrl;
  $("#adminUrlText").textContent = publicUrl.startsWith("http") ? new URL(adminPath, publicUrl).toString() : adminPath;
  $("#downloadQrLink").href = "/api/admin/qrcode.png";
}

async function loadSite() {
  const site = await api("/api/admin/site");
  setEditorSite(site);
}

function renderStats(stats) {
  const today = stats.daily?.[todayKey()] || {};
  $("#todayVisits").textContent = today.visits || 0;
  $("#totalVisits").textContent = stats.totalVisits || 0;
  $("#contactClicks").textContent = stats.contactClicks || 0;
  $("#wechatCopyClicks").textContent = stats.wechatCopyClicks || 0;
  $("#qrPageViews").textContent = stats.qrPageViews || 0;

  const rows = Object.entries(stats.daily || {}).slice(-14);
  const maxVisits = Math.max(1, ...rows.map(([, item]) => item.visits || 0));

  $("#trendChart").innerHTML = rows.length
    ? rows.map(([date, item]) => `
      <div class="chart-row">
        <span>${date.slice(5)}</span>
        <div class="bar-track"><div class="bar" style="width:${Math.max(4, ((item.visits || 0) / maxVisits) * 100)}%"></div></div>
        <span>访 ${item.visits || 0}</span>
        <span>联 ${item.contactClicks || 0}</span>
      </div>
    `).join("")
    : '<p class="muted">暂无访问数据</p>';
}

async function loadStats() {
  const stats = await api("/api/admin/stats");
  renderStats(stats);
}

async function loadQrCode() {
  try {
    const data = await api("/api/admin/qrcode");
    $("#qrPreview").innerHTML = `<img src="${data.dataUrl}" alt="正式前台网址二维码" />`;
    $("#publicUrlText").textContent = data.publicUrl;
    await loadStats();
    showToast("二维码已生成");
  } catch (error) {
    $("#qrPreview").textContent = error.message;
    showToast(error.message);
  }
}

async function login(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  try {
    await api("/api/admin/login", {
      method: "POST",
      body: JSON.stringify({
        username: form.get("username"),
        password: form.get("password")
      })
    });
    showDashboard();
    await Promise.all([loadSite(), loadStats()]);
    showToast("登录成功");
  } catch (error) {
    showToast(error.message);
  }
}

async function saveSite(site = getEditorSite()) {
  await api("/api/admin/site", {
    method: "PUT",
    body: JSON.stringify(site)
  });
  setEditorSite(site);
}

async function saveSiteFromButton() {
  try {
    await saveSite();
    showToast("内容已保存");
  } catch (error) {
    showToast(error.message.includes("JSON") ? "JSON 格式有误" : error.message);
  }
}

function updateContactQrPath(site, url) {
  const contact = (site.modules || []).find((module) => module.type === "contact");
  if (!contact) throw new Error("未找到联系方式模块");
  contact.qrImage = url;
  return site;
}

function updateComparisonImage(site, key, url) {
  const comparison = (site.modules || []).find((module) => module.type === "comparison");
  if (!comparison) throw new Error("未找到清洁前后对比模块");
  comparison[key] = url;
  return site;
}

async function uploadImage(file, endpoint) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const result = await api(endpoint, {
          method: "POST",
          body: JSON.stringify({ dataUrl: reader.result })
        });
        resolve(result.url);
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = () => reject(new Error("图片读取失败"));
    reader.readAsDataURL(file);
  });
}

async function uploadWechatQr(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const url = await uploadImage(file, "/api/admin/upload/wechat-qr");
    const site = updateContactQrPath(getEditorSite(), url);
    await saveSite(site);
    showToast("微信二维码已上传并保存");
  } catch (error) {
    showToast(error.message);
  } finally {
    event.target.value = "";
  }
}

async function uploadCompareImage(event, key, endpoint, label) {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const url = await uploadImage(file, endpoint);
    const site = updateComparisonImage(getEditorSite(), key, url);
    await saveSite(site);
    showToast(`${label}已上传并保存`);
  } catch (error) {
    showToast(error.message);
  } finally {
    event.target.value = "";
  }
}

async function logout() {
  await api("/api/admin/logout", { method: "POST", body: "{}" }).catch(() => {});
  showLogin();
  showToast("已退出");
}

async function init() {
  $("#loginForm").addEventListener("submit", login);
  $("#saveSiteBtn").addEventListener("click", saveSiteFromButton);
  $("#refreshStatsBtn").addEventListener("click", () => loadStats().then(() => showToast("统计已刷新")));
  $("#loadQrBtn").addEventListener("click", loadQrCode);
  $("#wechatQrFile").addEventListener("change", uploadWechatQr);
  $("#beforeImageFile").addEventListener("change", (event) => uploadCompareImage(event, "beforeImage", "/api/admin/upload/compare-before", "清洁前图片"));
  $("#afterImageFile").addEventListener("change", (event) => uploadCompareImage(event, "afterImage", "/api/admin/upload/compare-after", "清洁后图片"));
  $("#formatBtn").addEventListener("click", () => {
    try {
      setEditorSite(getEditorSite());
      showToast("已格式化");
    } catch (error) {
      showToast("JSON 格式有误");
    }
  });
  $("#logoutBtn").addEventListener("click", logout);

  try {
    await loadSite();
    await loadStats();
    showDashboard();
  } catch (error) {
    showLogin();
  }
}

init();
