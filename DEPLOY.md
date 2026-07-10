# 公网部署与固定二维码方案

当前本地地址 `http://localhost:3000/` 只能自己访问，不能印到宣传单。正式使用时需要把项目部署到公网，并在后台配置一个长期不变的正式前台网址。

## 当前项目技术栈

这是一个 Node.js 项目，不是 Next.js、React 或 Vite。

- 启动命令：`npm start`
- 服务入口：`server.js`
- 前台文件：`public/index.html`
- 后台文件：`public/admin.html`
- 内容数据：`data/site.json`
- 统计数据：`data/stats.json`

## 推荐结构

- 前台固定地址：`https://你的域名/`
- 后台固定地址：`https://你的域名/admin`
- 宣传二维码指向：`https://你的域名/`

只要正式前台网址不变，以后后台怎么修改内容，二维码都不需要重做。

## 最简单推荐：Render Web Service

Render 可以直接部署 Node.js 项目，并自动提供 HTTPS 公网地址。这个项目已经带了 `render.yaml`，用于创建 Web Service 和 1GB 持久磁盘。

持久磁盘很重要：后台修改的内容、访问统计、上传的微信二维码都需要长期保存。

## 部署步骤

1. 准备一个域名，例如 `clean.example.com`。
2. 把域名解析到服务器或云平台。
3. 在服务器安装 Node.js 18 或更新版本。
4. 上传本项目文件夹。
5. 在项目目录执行：

```bash
npm install
npm start
```

6. 配置 HTTPS。可以使用 Nginx + Let's Encrypt，或使用自带 HTTPS 的云平台。
7. 登录后台，把 `deploy.publicUrl` 改成正式前台地址，例如：

```json
"publicUrl": "https://clean.example.com/"
```

8. 在后台“二维码管理”里生成并下载高清二维码。
9. 用微信扫一扫测试二维码，确认直接进入前台首页。

如果使用 Render：

1. 把本项目上传到 GitHub 仓库。
2. 打开 Render，新建 Blueprint 或 Web Service。
3. 选择该 GitHub 仓库。
4. Render 会读取 `render.yaml`。
5. 设置后台账号环境变量：
   - `ADMIN_USER`
   - `ADMIN_PASSWORD`
6. 部署完成后会得到一个 `https://xxx.onrender.com/` 临时公网地址。
7. 先把这个地址填入后台 `deploy.publicUrl`。
8. 后续绑定正式域名后，再把 `deploy.publicUrl` 改成正式域名。

## 生产环境变量

```bash
ADMIN_USER=你的后台账号
ADMIN_PASSWORD=强密码
SESSION_SECRET=一串足够长的随机字符
PORT=3000
```

Windows PowerShell 示例：

```powershell
$env:ADMIN_USER="你的后台账号"
$env:ADMIN_PASSWORD="强密码"
$env:SESSION_SECRET="一串足够长的随机字符"
npm start
```

## Nginx 反向代理示例

```nginx
server {
  listen 80;
  server_name clean.example.com;
  return 301 https://$host$request_uri;
}

server {
  listen 443 ssl;
  server_name clean.example.com;

  ssl_certificate /etc/letsencrypt/live/clean.example.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/clean.example.com/privkey.pem;

  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

## 二维码注意事项

- 二维码必须指向正式前台首页，不要指向后台。
- 后台会阻止基于 `localhost` 生成二维码。
- 宣传单印刷前，请用微信扫一扫测试。
- 后续只修改后台内容，不修改正式网址，二维码可以长期继续使用。
