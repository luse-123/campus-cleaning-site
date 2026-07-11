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
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2000);
}

function moduleId(module) {
  return `module-${escapeHtml(module.id)}`;
}

function sectionHead(module) {
  return `
    <div class="section-head">
      <span class="section-kicker">${escapeHtml(module.kicker || "")}</span>
      <h2>${escapeHtml(module.title || "")}</h2>
      ${module.subtitle ? `<p>${escapeHtml(module.subtitle)}</p>` : ""}
    </div>
  `;
}

function iconBubble(icon = "✦") {
  return `<span class="icon-bubble" aria-hidden="true">${escapeHtml(icon)}</span>`;
}

function defaultSvg(label, tone = "green") {
  const color = tone === "blue" ? "%232d8ce8" : tone === "orange" ? "%23f59f16" : "%2310a36f";
  return `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='360' viewBox='0 0 640 360'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' x2='1' y1='0' y2='1'%3E%3Cstop stop-color='%23f6fff9'/%3E%3Cstop offset='1' stop-color='%23e6f7ef'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='640' height='360' rx='34' fill='url(%23g)'/%3E%3Cpath d='M84 260h472M132 236V124h132v112M376 236V96h128v140M164 154h68M164 184h68M408 128h64M408 158h64M408 188h64' stroke='${color}' stroke-width='12' stroke-linecap='round' fill='none' opacity='.8'/%3E%3Ctext x='320' y='305' text-anchor='middle' font-family='Microsoft YaHei,Arial' font-size='32' font-weight='700' fill='%23305248'%3E${encodeURIComponent(label)}%3C/text%3E%3C/svg%3E`;
}

function renderHero(site) {
  const brand = site.brand || {};
  document.title = brand.title || brand.siteName || "校园宿舍上门保洁";
  $("#logoText").textContent = brand.logoText || "净";
  $("#schoolName").textContent = brand.schoolName || "";
  $("#siteName").textContent = brand.siteName || "";
  $("#heroTitle").innerHTML = escapeHtml(brand.title || "").replace("宿舍上门保洁", "<span>宿舍上门保洁</span>");
  $("#heroSubtitle").textContent = brand.subtitle || "";
  $("#heroIntro").textContent = brand.intro || "";
  $("#trustTags").innerHTML = (brand.trustTags || [])
    .map((tag) => `<li>${escapeHtml(tag)}</li>`)
    .join("");
}

function renderComparison(module) {
  const before = module.beforeImage || defaultSvg("清洁前图片占位", "orange");
  const after = module.afterImage || defaultSvg("清洁后图片占位", "green");
  return `
    <section class="section compare-section" id="${moduleId(module)}">
      ${sectionHead(module)}
      <div class="compare-card">
        <figure>
          <span>${escapeHtml(module.beforeLabel || "清洁前")}</span>
          <img src="${escapeHtml(before)}" alt="${escapeHtml(module.beforeLabel || "清洁前")}" />
        </figure>
        <div class="compare-arrow" aria-hidden="true">→</div>
        <figure>
          <span>${escapeHtml(module.afterLabel || "清洁后")}</span>
          <img src="${escapeHtml(after)}" alt="${escapeHtml(module.afterLabel || "清洁后")}" />
        </figure>
      </div>
    </section>
  `;
}

function renderUseCases(module) {
  return `
    <section class="section" id="${moduleId(module)}">
      ${sectionHead(module)}
      <div class="use-grid">
        ${(module.items || []).map((item) => `
          <article class="mini-card">
            ${iconBubble(item.icon)}
            <h3>${escapeHtml(item.title)}</h3>
            <p>${escapeHtml(item.desc || "")}</p>
          </article>
        `).join("")}
      </div>
    </section>
  `;
}

function renderServiceAreas(module) {
  return `
    <section class="section" id="${moduleId(module)}">
      ${sectionHead(module)}
      <div class="area-grid">
        ${(module.items || []).map((item, index) => `
          <article class="area-card ${index % 2 ? "blue" : "green"}">
            <div class="area-card-head">
              ${iconBubble(item.icon || (index % 2 ? "💧" : "⌂"))}
              <div>
                <h3>${escapeHtml(item.title)}</h3>
                <p>${escapeHtml(item.desc || "")}</p>
              </div>
            </div>
            <ul class="tag-list">
              ${(item.tags || []).map((tag) => `<li>${escapeHtml(tag)}</li>`).join("")}
            </ul>
          </article>
        `).join("")}
      </div>
    </section>
  `;
}

function renderPrices(module) {
  return `
    <section class="section" id="${moduleId(module)}">
      ${sectionHead(module)}
      <div class="price-grid">
        ${(module.items || []).map((item, index) => `
          <article class="price-card tone-${index + 1}">
            ${item.badge ? `<span class="price-badge">${escapeHtml(item.badge)}</span>` : ""}
            <h3>${escapeHtml(item.title)}</h3>
            <div class="price">${escapeHtml(item.price || "")}</div>
            <p>${escapeHtml(item.desc || "")}</p>
            <button type="button" data-scroll-to="module-contact" data-contact-intent="price">
              微信咨询具体价格
            </button>
          </article>
        `).join("")}
      </div>
    </section>
  `;
}

function renderProcess(module) {
  return `
    <section class="section" id="${moduleId(module)}">
      ${sectionHead(module)}
      <div class="process-card">
        ${(module.items || []).map((item, index) => `
          <article class="process-step">
            <span class="step-number">${String(index + 1).padStart(2, "0")}</span>
            ${iconBubble(item.icon || "✓")}
            <div>
              <h3>${escapeHtml(item.title)}</h3>
              <p>${escapeHtml(item.desc || "")}</p>
            </div>
          </article>
        `).join("")}
      </div>
    </section>
  `;
}

function renderContact(module) {
  const qr = module.qrImage
    ? `<img src="${escapeHtml(module.qrImage)}" alt="微信二维码" />`
    : `<span>微信二维码<br />占位图</span>`;

  return `
    <section class="section contact-section" id="${moduleId(module)}">
      ${sectionHead(module)}
      <article class="contact-card">
        <div class="qr-box">${qr}</div>
        <div class="contact-info">
          <h3>${escapeHtml(module.contactText || "微信咨询更方便")}</h3>
          <dl>
            <div><dt>微信号</dt><dd>${escapeHtml(module.wechatId || "")}</dd></div>
            <div><dt>服务范围</dt><dd>${escapeHtml(module.serviceRange || "")}</dd></div>
            <div><dt>可咨询时间</dt><dd>${escapeHtml(module.availableTime || "")}</dd></div>
            <div><dt>提示</dt><dd>${escapeHtml(module.guide || "")}</dd></div>
          </dl>
          <div class="contact-actions">
            <button class="primary-action" type="button" id="copyWechat">复制微信号</button>
            <button class="secondary-action" type="button" data-scroll-to="top">返回顶部</button>
          </div>
        </div>
      </article>
    </section>
  `;
}

function renderGenericCards(module) {
  return `
    <section class="section" id="${moduleId(module)}">
      ${sectionHead(module)}
      <div class="use-grid">
        ${(module.items || []).map((item) => `
          <article class="mini-card">
            ${iconBubble(item.icon)}
            <h3>${escapeHtml(item.title)}</h3>
            <p>${escapeHtml(item.desc || "")}</p>
          </article>
        `).join("")}
      </div>
    </section>
  `;
}

function renderModules(site) {
  const html = (site.modules || [])
    .filter((module) => module.enabled !== false)
    .map((module) => {
      if (module.type === "comparison") return renderComparison(module);
      if (module.type === "useCases") return renderUseCases(module);
      if (module.type === "serviceAreas") return renderServiceAreas(module);
      if (module.type === "prices") return renderPrices(module);
      if (module.type === "process") return renderProcess(module);
      if (module.type === "contact") return renderContact(module);
      if (module.type === "cards") return renderGenericCards(module);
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
        showToast("微信号已复制，可以去微信添加");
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
  $("#moduleRoot").innerHTML = '<section class="section"><article class="mini-card">页面加载失败，请稍后再试。</article></section>';
});
