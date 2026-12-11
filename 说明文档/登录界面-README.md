# 前端开发 · 登录界面

> 改登录界面前先读 `铁律-README.md`（特别是第 19 条：明文授权码）。

## 1. 原版（纯静态）

```
原版/
├── index.html            # 登录（form action="index.html" method="post"，无真实后端）
├── register.html         # 注册（邮箱 + 验证码 + 密码 + 确认密码 + 用户名）
├── forget_password.html  # 找回密码
└── static/
    ├── general.css       # 全站：body 居中 + #card_form 玻璃卡片 + #back_to_login
    ├── index.css / register.css / forget_password.css
    ├── card_form.js      # 3D 倾斜效果
    └── img/ (PC_Mountain.png, PE_Mountain.png, icon.png)
```

**3D 卡片效果（`card_form.js`）**：

- 仅在 `matchMedia("(hover: hover) and (pointer: fine)")` 为真时启用（`isDesktop` 为假则整个脚本不绑定任何事件）
- `mouseenter` 时把 transition 调为 `transform 0.3s ease-out, box-shadow 0.3s ease-out` 并重置 `isFirstMove`
- `mousemove`：第一次移动沿用 0.3s 过渡，之后切成 `transform 0.1s ease-out, box-shadow 0.3s ease`（避免跟手延迟）
- `percentX/percentY`（0–1）→ 最大旋转 **15 度**，附加 `skewX/skewY` 各 ±3 度、`translateY(-2px)`、`perspective(1000px)`
- 阴影随旋转方向偏移：`boxShadow = (-rotateY*2)px (rotateX*2)px 50px rgba(0,0,0,0.8), 0 0 30px rgba(123,104,174,0.3)`
- `mouseleave` 复位为 `perspective(1000px) rotateX(0) ... translateY(0px)` + `0 8px 32px rgba(0,0,0,0.6)`
- 背景图按端切换：`general.css` 用 `PC_Mountain.png`，媒体查询内用 `PE_Mountain.png`

**三页的表单字段**（`name` 即后端取值键）：

| 页面 | `form` | 字段 |
|---|---|---|
| `index.html` | `action="index.html" method="post"`（**无后端，提交即刷新本页**） | `email_address`(email,required) / `password`(required,minlength=8) / `remember_me_checkbox`(默认 checked) |
| `register.html` | `action="" method="post"`（提交到本页） | `email_address` / `verification_code`（配 `#get_code_button`「获取验证码」，**纯前端无实现**）/ `new_password` / `confirm_password` / `username` |
| `forget_password.html` | `action="" method="post"`（提交到本页） | `email_address` / `verification_code`（同样配 `#get_code_button`）/ `new_password` —— **只有 3 个字段，没有 `confirm_password`、没有 `username`**，按钮文案是「确定」 |

## 2. Flask 版

```
Flask版/
├── src/
│   ├── __init__.py       # 空文件
│   └── app.py            # Flask 应用
├── templates/ (index.html, register.html, forget_password.html)
└── static/ (card_form.js, general.css, index.css, register.css, forget_password.css, img/)
```

**`app.py` 路由**：

| 路由 | 方法 | 行为 |
|---|---|---|
| `/` | GET/POST | GET 渲染 `index.html`；POST 取 `email_address / password / remember_me_checkbox` 后 `print` 并返回 `"登录成功！"`（**无真实校验/无数据库**） |
| `/forget_password` | GET | 渲染 `forget_password.html` |
| `/register` | GET | 渲染 `register.html`（**未实现 POST，注册表单提交会 405**） |

**Flask 配置**：`static_folder="../static"`、`template_folder="../templates"`；`app.run(debug=True, host="0.0.0.0")`。

**模板静态资源**：统一用 `{{ url_for('static', filename='...') }}`（与原版的相对路径写法不同，改动时注意区分）。

> ✅ **`email_service.py` 已移除（2026-12-10）**：原文件硬编码 163 授权码且 `import` 即发信，已在 163 后台重置授权码并删除该文件。若以后需要发信，改为函数包裹 + 环境变量读取（如 `os.environ.get("SMTP_PASSWORD")`），禁止写死。

## 3. 登录界面相关静态资源

```
登录界面/{原版,Flask版}/static/img/
└── PC_Mountain.png / PE_Mountain.png / icon.png   # 背景图按端切换 + 站点图标
```