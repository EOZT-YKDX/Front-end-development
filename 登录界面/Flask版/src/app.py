# -*- coding:utf-8 -*- #

# Author: YKDX
# Version: 1.0.0
# Date Creation: 2026/10/3
# Date Modified: 2026/10/9
# Program Name: app

from flask import Flask, request, render_template

app = Flask(
    __name__,
    static_folder="../static",
    template_folder="../templates",
)

@app.route("/", methods=["GET", "POST"])
def login() -> str:
    if request.method == "POST":
        # 获取表单数据
        email = request.form.get("email_address")
        password = request.form.get("password")
        remember_me = request.form.get("remember_me_checkbox")
        
        # 打印接收到的数据（实际项目中应验证并处理）
        print(f"邮箱: {email}")
        print(f"密码: {password}")
        print(f"记住密码: {remember_me}")
        
        return "登录成功！"
    
    # GET 请求返回登陆页面
    return render_template("index.html")

@app.route("/forget_password", methods=["GET"])
def forget_password() -> str:
    return render_template("forget_password.html")

@app.route("/register", methods=["GET"])
def register() -> str:
    return render_template("register.html")

if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0")