#!/usr/bin/env python3
"""
生成SHA256密码哈希工具
"""

import hashlib
import getpass

def generate_password_hash():
    """生成密码的SHA256哈希"""
    print("🔐 SHA256密码哈希生成器")
    print("=" * 40)
    
    while True:
        # 获取密码输入
        password = getpass.getpass("请输入密码: ")
        confirm_password = getpass.getpass("请确认密码: ")
        
        if password != confirm_password:
            print("❌ 两次输入的密码不一致，请重新输入")
            continue
            
        if not password:
            print("❌ 密码不能为空")
            continue
            
        # 生成SHA256哈希
        password_hash = hashlib.sha256(password.encode()).hexdigest()
        
        print("\n" + "=" * 40)
        print("✅ 密码哈希生成成功！")
        print("=" * 40)
        print(f"原始密码: {'*' * len(password)}")
        print(f"SHA256哈希: {password_hash}")
        print("=" * 40)
        
        # 显示配置代码
        print("\n📋 在 app.py 中更新 ADMIN_CONFIG:")
        print(f"""ADMIN_CONFIG = {{
    'username': 'admin',
    'password_hash': '{password_hash}'
}}""")
        
        break

def verify_password_hash():
    """验证密码哈希"""
    print("\n🔍 密码哈希验证工具")
    print("=" * 40)
    
    password = getpass.getpass("请输入要验证的密码: ")
    stored_hash = input("请输入存储的哈希值: ")
    
    # 计算输入密码的哈希
    computed_hash = hashlib.sha256(password.encode()).hexdigest()
    
    print("\n" + "=" * 40)
    print("🔍 验证结果:")
    print(f"输入密码的哈希: {computed_hash}")
    print(f"存储的哈希: {stored_hash}")
    
    if computed_hash == stored_hash:
        print("✅ 密码匹配！")
    else:
        print("❌ 密码不匹配！")
    print("=" * 40)

def main():
    """主函数"""
    while True:
        print("\n🔐 SHA256密码工具")
        print("1. 生成密码哈希")
        print("2. 验证密码哈希")
        print("3. 退出")
        
        choice = input("\n请选择操作 (1-3): ").strip()
        
        if choice == '1':
            generate_password_hash()
        elif choice == '2':
            verify_password_hash()
        elif choice == '3':
            print("👋 再见！")
            break
        else:
            print("❌ 无效选择，请重新输入")

if __name__ == '__main__':
    main()
