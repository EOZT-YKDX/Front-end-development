# 前端开发

纯前端静态站点合集，共 4 个子项目：个人博客、前端工具、前端游戏与性格测试。全部使用原生 HTML / CSS / JavaScript 构建，数据通过 JSON 驱动，可直接部署到任意静态托管平台（如 Cloudflare Pages）。其中个人博客额外带轻量后端（Cloudflare Pages Functions + D1，仅用于联系页留言板与内容管理），其余三站纯静态无需后端。

## 子项目一览

| 目录 | 名称 | 说明 |
| --- | --- | --- |
| [个人博客](./个人博客/) | YKDX Blog | 个人博客主页，包含首页、关于、相册、归档、项目、联系与赞助等页面，含 Sveltia CMS 后台与留言板 |
| [前端工具](./前端工具/) | 前端效率工具 | 11 款纯前端效率工具，数据全程本地处理 |
| [前端游戏](./前端游戏/) | 浏览器小游戏 | 5 款小游戏，点开即玩，成绩本地保存 |
| [性格测试](./性格测试/) | 性格测试 | Cati 小猫 + MBTI 十六型人格 + 情感人设，三类型同页切换 |

## 个人博客

- 页面：首页、关于、相册、归档、项目、联系、赞助
- 数据驱动：页面内容由 `data/` 下的 JSON 文件维护
- 资源：`static/css`、`static/js`、`static/img` 按 common / index / pages 分层组织
- 内容管理：`admin/`（仓库根）为 Sveltia CMS 后台，全站文案可后台统一编辑（保存即自动部署）
- 后端：`functions/` 为 Cloudflare Pages Functions，联系页留言板 + 留言审核；`migrations/` 为 D1 表结构
- 部署：GitHub 仓库 `EOZT-YKDX/blog` 通过 Git 集成自动部署（详见 [说明文档/博客-README.md](./说明文档/博客-README.md)）

## 前端工具

11 款纯前端效率工具，均在浏览器端完成计算，数据不上传服务器：

- **Text & Code**：Markdown 编辑器、JSON 格式化、文本差异对比
- **Encode & Security**：Base64 编解码、JWT 解析、哈希计算（Web Crypto）
- **Image & File**：图片格式转换、二维码生成、ZIP 压缩与解压
- **Utility**：时间戳转换、Cron 表达式解析

## 前端游戏

5 款浏览器小游戏，无需安装，成绩本地保存：

- 合成曼波（Matter.js 物理合成）
- 2048（网格数字合并）
- 贪吃蛇（实时移动）
- 打砖块（Canvas 碰撞）
- 无尽跑酷（Three.js 3D）

## 性格测试

三种测试类型同页切换，均随机抽题、全程本地计算，结果仅保存在浏览器 localStorage（支持断点续做与历史记录）：

- **Cati 小猫测试**：孟买猫、金渐层、银渐层、奶牛猫、布偶、暹罗、狸花、橘猫 8 个维度，60 道双选项题
- **MBTI 十六型人格测试**：E/I、S/N、T/F、J/P 四轴，40 题 5 点量表
- **情感人设测试**：重力、浮力、电波、深海、月光等 12 个维度，71 道双选项题

## 技术栈

- HTML / CSS / JavaScript（原生，无框架）
- JSON 数据驱动
- 第三方库按需引入：Matter.js、Three.js、fflate、cronstrue 等
- 个人博客：Sveltia CMS（内容管理）+ Cloudflare Pages Functions + D1（留言板后端）

## 目录结构

每个子项目遵循统一的目录规范：

```
子项目/
├── data/          # 站点与页面内容数据（JSON）
├── static/
│   ├── css/       # 样式（common / 页面专属）
│   ├── js/        # 脚本（common / 页面专属）
│   └── img/       # 图片、图标等静态资源
├── index.html     # 入口页面
├── robots.txt
└── sitemap.xml
```

## 部署

均为纯静态资源，可直接部署到任意静态托管平台。仓库内包含 `_headers`、`robots.txt`、`sitemap.xml` 等文件，适用于 Cloudflare Pages 等平台。

个人博客（`https://ykdx.us.ci`）通过 GitHub 仓库 `EOZT-YKDX/blog` 的 **Git 集成自动部署**：推送 main 分支即触发 Cloudflare Pages 构建上线，`functions/` 目录自动探测为 Pages Functions。

## 版权

站点内容以 CC BY-NC-SA 4.0 协议共享，版权归作者（YKDX）所有。
