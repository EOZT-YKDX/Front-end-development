# -*- coding:utf-8 -*- #

# Author: YKDX
# Version: 1.0.0
# Date Creation: 2026/10/9
# Date Modified: 2026/10/9
# Program Name: email_service

# 163邮箱授权码: TCwiJNzCRJeEs3tq

import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

# 邮件配置
smtp_server = 'smtp.163.com'
smtp_port = 465  # 163邮箱使用465端口（SSL）
sender_email = 'A7585483@163.com'
sender_password = 'TCwiJNzCRJeEs3tq'
receiver_email = '1204894029@qq.com'

# 创建邮件
message = MIMEMultipart()
message['From'] = sender_email
message['To'] = receiver_email
message['Subject'] = '测试邮件AAA'

# 添加邮件正文
body = '这是一封测试邮件'
message.attach(MIMEText(body, 'plain'))

# 发送邮件
server = None  # 初始化变量
try:
    # 创建 SSL 连接（163邮箱使用465端口）
    server = smtplib.SMTP_SSL(smtp_server, smtp_port)
    server.login(sender_email, sender_password)
    
    # 发送邮件
    server.send_message(message)
    print('邮件发送成功！')
    
except Exception as e:
    print(f'邮件发送失败：{e}')
    
finally:
    if server:  # 确保 server 已定义再关闭
        server.quit()  # 关闭连接