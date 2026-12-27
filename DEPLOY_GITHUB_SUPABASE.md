# 🍅 番茄列车 · 0 成本永久上线指南（GitHub Pages + Supabase）

按照下面 4 步，**5 分钟**就能把你的番茄列车上线到公网 HTTPS 网址，**永久 0 成本、永不休眠、不丢数据**，之后每次改代码只要 `git push` 就会自动更新给所有朋友！

---

## 第 1 步：免费创建 Supabase 数据库（2 分钟）

1. 打开 [supabase.com](https://supabase.com) → 用 GitHub 账号免费登录 → 点击 **New Project**。
2. 填项目名（例如 `tomato-train`）、设置一个数据库密码、地区建议选 **Northeast Asia (Tokyo)** 或 **Southeast Asia (Singapore)**（国内访问较快）→ 创建项目（等约 1 分钟）。
3. 建表与安全策略：
   - 左侧菜单点 **SQL Editor** → **New query**。
   - 打开本项目的 [`supabase/schema.sql`](./supabase/schema.sql)，全选复制粘贴进去，点右下角 **Run**（看到 `Success` 即完成）。
4. 邮箱验证防刷（保持开启即可）：
   - Supabase 默认已开启 **Confirm email**，无需改动；建议在 **Authentication → URL Configuration** 里把 **Site URL** 填成你的 GitHub Pages 网址（`https://<你的GitHub用户名>.github.io/tomato-train/`），这样点击验证邮件会自动跳回你的番茄列车。
5. 复制 2 个公开连接密钥：
   - 左侧菜单点 **Project Settings（齿轮）** → **API**。
   - 记下 **Project URL**（`https://xxxx.supabase.co`）和 **anon public** key。

---

## 第 2 步：推送代码到 GitHub（1 分钟）

1. 在 [github.com/new](https://github.com/new) 新建一个仓库，例如 `tomato-train`（公开仓库即可免费开启 GitHub Pages；你的个人历史数据已被 `.gitignore` 自动排除，不会上传到 GitHub）。
2. 在本目录（`tomato-train-app`）打开终端，运行：
   ```bash
   git remote add origin https://github.com/<你的GitHub用户名>/tomato-train.git
   git branch -M main
   git push -u origin main
   ```

---

## 第 3 步：填入 2 个 Secret，开启自动部署（1 分钟）

1. 打开你的 GitHub 仓库 → **Settings** → 左侧 **Secrets and variables** → **Actions** → 点 **New repository secret**，依次添加 2 个：
   - Name: `VITE_SUPABASE_URL`，Value: 填刚才复制的 Project URL
   - Name: `VITE_SUPABASE_ANON_KEY`，Value: 填刚才复制的 anon public key
2. 左侧点 **Pages** → **Build and deployment** → Source 选择 **GitHub Actions**。
3. 顶部点 **Actions** → 选中 **Deploy Tomato Train to GitHub Pages** → 点 **Run workflow**（约 1 分钟部署完成，以后每次 `git push` 都会自动部署！）。
4. 部署完成后，在 Pages 页面就能看到你的永久公网网址：
   `https://<你的GitHub用户名>.github.io/tomato-train/`

---

## 第 4 步：导入你的历史数据 & 发给朋友上车

1. 打开上面的公网网址 → **注册新乘客**（如用户名 `raymond`）。
2. 登录后点击右上角 **账号安全 → 多端访问与导入导出 → 合并导入旧版 JSON 备份**，选择本目录下的 `raymond-history-backup.json`。
3. 你的 12/07–12/15 历史记录、日计划、日复盘与 12 月计划立刻同步到云端，iPad Safari 登录同一账号立即同步！
4. 在「列车车厢」新建一节车厢，把**网址 + 6 位邀请码**发给朋友，大家就能一起上车专注啦！
