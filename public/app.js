const state = {
  site: null
};

const $ = (selector, root = document) => root.querySelector(selector);

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function postTrack(path) {
  fetch(path, { method: "POST", keepalive: true }).catch(() => {});
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 1800);
}

function renderHero(site) {
  const brand = site.brand || {};
  document.title = brand.title || brand.siteName || "校园宿舍保洁";
  $("#logoText").textContent = brand.logoText || "净";
  $("#siteName").textContent = brand.siteName || "";
  $("#schoolLine").textContent = `${brand.schoolName || "校园"} · 非官方校园服务`;
  $("#schoolName").textContent = brand.schoolName || "";
  $("#heroTitle").textContent = brand.title || "";
  $("#heroSubtitle").textContent = brand.subtitle || "";
  $("#heroIntro").textContent = brand.intro || "";
  $("#primaryButton").textContent = brand.primaryButton || "查看服务区域";
  $("#secondaryButton").textContent = brand.secondaryButton || "查看联系方式";
  $("#trustTags").innerHTML = (brand.trustTags || [])
    .map((tag) => `<li class="tag">${escapeHtml(tag)}</li>`)
    .join("");
}

function sectionHead(module) {
  return `
    <div class="section-head">
      <p class="eyebrow">${escapeHtml(module.title)}</p>
      <h2>${escapeHtml(module.title)}</h2>
      <p class="muted">${escapeHtml(module.subtitle || "")}</p>
    </div>
  `;
}

function renderCards(module) {
  return `
    <section class="section" id="module-${escapeHtml(module.id)}">
      ${sectionHead(module)}
      <div class="card-grid">
        ${(module.items || []).map((item) => `
          <article class="card">
            <h3>${escapeHtml(item.title)}</h3>
            <p class="muted">${escapeHtml(item.desc || "")}</p>
            <ul class="trust-tags">
              ${(item.tags || []).map((tag) => `<li class="tag">${escapeHtml(tag)}</li>`).join("")}
            </ul>
          </article>
        `).join("")}
      </div>
    </section>
  `;
}

function renderPrices(module) {
  return `
    <section class="section" id="module-${escapeHtml(module.id)}">
      ${sectionHead(module)}
      <div class="card-grid">
        ${(module.items || []).map((item) => `
          <article class="card price-card">
            <h3>${escapeHtml(item.title)}</h3>
            <div class="price">${escapeHtml(item.price || "")}</div>
            <p class="muted">${escapeHtml(item.desc || "")}</p>
            <button class="secondary-btn" type="button" data-scroll-to="module-contact" data-contact-intent="price">微信咨询具体价格</button>
          </article>
        `).join("")}
      </div>
    </section>
  `;
}

function renderList(module) {
  return `
    <section class="section" id="module-${escapeHtml(module.id)}">
      ${sectionHead(module)}
      <article class="card">
        <ul class="simple-list">
          ${(module.items || []).map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
        </ul>
      </article>
    </section>
  `;
}

function renderContact(module) {
  const qr = module.qrImage
    ? `<img src="${escapeHtml(module.qrImage)}" alt="微信二维码" />`
    : "微信二维码\n图片占位";

  return `
    <section class="section" id="module-${escapeHtml(module.id)}">
      ${sectionHead(module)}
      <article class="card contact-card">
        <div class="qr-box">${qr}</div>
        <dl class="info-list">
          <div class="info-row"><dt>微信号</dt><dd>${escapeHtml(module.wechatId || "")}</dd></div>
          <div class="info-row"><dt>联系方式</dt><dd>${escapeHtml(module.contactText || "添加微信了解")}</dd></div>
          <div class="info-row"><dt>服务范围</dt><dd>${escapeHtml(module.serviceRange || "")}</dd></div>
          <div class="info-row"><dt>可咨询时间</dt><dd>${escapeHtml(module.availableTime || "")}</dd></div>
          <div class="info-row"><dt>提示</dt><dd>${escapeHtml(module.guide || "")}</dd></div>
        </dl>
        <div class="action-stack">
          <button class="primary-btn" type="button" id="copyWechat">复制微信号</button>
          <button class="secondary-btn" type="button" data-scroll-to="top">返回顶部</button>
        </div>
      </article>
    </section>
  `;
}

function renderModules(site) {
  const html = (site.modules || [])
    .filter((module) => module.enabled !== false)
    .map((module) => {
      if (module.type === "cards") return renderCards(module);
      if (module.type === "prices") return renderPrices(module);
      if (module.type === "list") return renderList(module);
      if (module.type === "contact") return renderContact(module);
      return "";
    })
    .join("");

  $("#moduleRoot").innerHTML = html;
  $("#footerName").textContent = site.brand?.siteName || "";
  $("#footerText").textContent = site.footer?.text || "";
  $("#footerDisclaimer").textContent = site.footer?.disclaimer || "";
  $("#footerCopyright").textContent = site.footer?.copyright || "";
}

function getContactModule() {
  return (state.site.modules || []).find((module) => module.type === "contact") || {};
}

function bindInteractions() {
  document.addEventListener("click", async (event) => {
    const scrollButton = event.target.closest("[data-scroll-to]");
    if (scrollButton) {
      const target = document.getElementById(scrollButton.dataset.scrollTo);
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      if (scrollButton.dataset.contactIntent) postTrack("/api/track/contact");
    }

    if (event.target.closest("#copyWechat")) {
      const wechatId = getContactModule().wechatId || "";
      postTrack("/api/track/contact");
      postTrack("/api/track/copy");
      try {
        await navigator.clipboard.writeText(wechatId);
        showToast("微信号已复制");
      } catch (error) {
        showToast(`微信号：${wechatId}`);
      }
    }
  });
}

async function init() {
  const response = await fetch("/api/site", { cache: "no-store" });
  state.site = await response.json();
  renderHero(state.site);
  renderModules(state.site);
  bindInteractions();
  postTrack("/api/track/visit");
}

init().catch(() => {
  $("#moduleRoot").innerHTML = '<section class="section"><article class="card">页面加载失败，请稍后再试。</article></section>';
});
