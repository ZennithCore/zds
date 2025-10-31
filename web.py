#!/usr/bin/env python3
"""
交易脚本管理器 - Web应用主程序
功能：管理script.py脚本的启动/停止，管理交易配置文件，管理员登录
"""

from flask import Flask, render_template, request, jsonify, session, redirect, url_for
import os
import json
import hashlib
from pathlib import Path
from functools import wraps
import threading

# 创建Flask应用
app = Flask(__name__)
app.secret_key = "d2181fb5-b14a-45d8-8c97-145cb69ffc47"

# 管理员配置
ADMIN_CONFIG = {
    'username': 'admin',
    'password_hash': ''
}
# 认证装饰器
def login_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if not session.get('logged_in'):
            if request.headers.get('X-Requested-With') == 'XMLHttpRequest':
                return jsonify({"success": False, "error": "需要登录"}), 401
            else:
                return redirect(url_for('login_page'))
        return f(*args, **kwargs)
    return decorated_function


# 脚本管理类 - 使用文件日志的版本
class ScriptManager:
    def __init__(self):
        self.process = None
        self.script_logs = []
        self.max_log_lines = 500
        self.script_path = "./deepseek_ok_带市场情绪+指标版本.py"
        self._lock = threading.RLock()
        self._collecting = False
        self._log_thread = None
        self.log_file = "script_output.log"
    
    def start_script(self):
        """启动脚本"""
        if self.is_running():
            self.add_log("⚠️ 脚本已在运行中")
            return False
        
        if not os.path.exists(self.script_path):
            self.add_log(f"❌ 脚本文件不存在: {self.script_path}")
            return False
        
        try:
            import subprocess
            import threading
            
            # 清空旧日志
            self.clear_logs()
            
            # 删除旧的日志文件
            if os.path.exists(self.log_file):
                os.remove(self.log_file)
            
            # 启动进程 - 使用无缓冲模式
            self.process = subprocess.Popen(
                ["python", "-u", self.script_path],  # -u 参数禁用缓冲
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                bufsize=0,  # 无缓冲
                universal_newlines=True,
                encoding='utf-8'
            )
            
            # 启动日志收集线程
            self._collecting = True
            self._log_thread = threading.Thread(target=self._collect_output, daemon=True)
            self._log_thread.start()
            
            self.add_log("🚀 脚本启动成功")
            self.add_log(f"📁 脚本路径: {os.path.abspath(self.script_path)}")
            self.add_log(f"🆔 进程ID: {self.process.pid}")
            self.add_log("=" * 50)
            self.add_log("📝 开始显示脚本输出:")
            self.add_log("=" * 50)
            return True
            
        except Exception as e:
            self.add_log(f"❌ 脚本启动失败: {str(e)}")
            return False
    
    def _collect_output(self):
        """收集脚本输出 - 使用文件监控的方式"""
        import time
        
        print("📜 开始收集脚本输出...")
        
        # 创建日志文件
        with open(self.log_file, 'w', encoding='utf-8') as f:
            f.write("=== 脚本输出开始 ===\n")
        
        while self._collecting and self.process and self.process.poll() is None:
            try:
                # 读取一行输出
                line = self.process.stdout.readline()
                if line:
                    cleaned_line = line.strip()
                    if cleaned_line:
                        print(f"📄 实时输出: {cleaned_line}")
                        # 同时写入文件和在内存中保存
                        self._write_to_log_file(cleaned_line)
                        self.add_script_output(cleaned_line)
                else:
                    # 如果没有输出，检查文件是否有新内容
                    self._check_log_file()
                    time.sleep(0.5)  # 降低CPU使用率
                    
            except Exception as e:
                print(f"❌ 日志收集错误: {e}")
                break
        
        # 读取剩余的输出
        self._read_remaining_output()
        
        self._collecting = False
        print("📜 停止收集脚本输出")
    
    def _write_to_log_file(self, message):
        """写入日志文件"""
        try:
            with open(self.log_file, 'a', encoding='utf-8') as f:
                f.write(f"{message}\n")
                f.flush()  # 立即刷新到磁盘
        except Exception as e:
            print(f"❌ 写入日志文件错误: {e}")
    
    def _check_log_file(self):
        """检查日志文件是否有新内容"""
        try:
            if os.path.exists(self.log_file):
                with open(self.log_file, 'r', encoding='utf-8') as f:
                    lines = f.readlines()
                    if len(lines) > len(self.script_logs):
                        # 有新内容，添加到内存日志
                        new_lines = lines[len(self.script_logs):]
                        for line in new_lines:
                            cleaned_line = line.strip()
                            if cleaned_line and not cleaned_line.startswith("==="):
                                self.add_script_output(cleaned_line)
        except Exception as e:
            print(f"❌ 检查日志文件错误: {e}")
    
    def _read_remaining_output(self):
        """读取剩余输出"""
        if self.process:
            try:
                # 尝试读取剩余输出
                remaining_output, _ = self.process.communicate(timeout=2)
                if remaining_output:
                    for line in remaining_output.splitlines():
                        cleaned_line = line.strip()
                        if cleaned_line:
                            self._write_to_log_file(cleaned_line)
                            self.add_script_output(cleaned_line)
            except subprocess.TimeoutExpired:
                pass
            except Exception as e:
                print(f"❌ 读取剩余输出错误: {e}")
            
            return_code = self.process.poll()
            if return_code is not None:
                status_msg = f"💤 脚本进程已结束，返回值: {return_code}"
                self.add_log(status_msg)
    
    def add_script_output(self, message):
        """添加脚本输出（不带时间戳）"""
        with self._lock:
            # 避免重复添加
            if not self.script_logs or self.script_logs[-1] != message:
                self.script_logs.append(message)
                print(f"✅ 添加到内存日志: {message}")
                
                # 限制日志长度
                if len(self.script_logs) > self.max_log_lines:
                    self.script_logs = self.script_logs[-self.max_log_lines:]
    
    def add_log(self, message):
        """添加系统日志（带时间戳）"""
        import time
        timestamp = time.strftime("%H:%M:%S")
        log_entry = f"[{timestamp}] {message}"
        
        with self._lock:
            self.script_logs.append(log_entry)
            print(f"✅ 添加系统日志: {log_entry}")
            
            # 限制日志长度
            if len(self.script_logs) > self.max_log_lines:
                self.script_logs = self.script_logs[-self.max_log_lines:]
    
    def get_logs(self, lines=100):
        """获取日志 - 线程安全版本"""
        with self._lock:
            # 检查文件是否有新内容
            if self.is_running():
                self._check_log_file()
            
            logs = self.script_logs[-lines:] if self.script_logs else []
            print(f"📊 返回日志数量: {len(logs)}")
            return logs
    
    def clear_logs(self):
        """清空日志"""
        with self._lock:
            self.script_logs = []
            # 也清空日志文件
            if os.path.exists(self.log_file):
                try:
                    os.remove(self.log_file)
                except:
                    pass
            self.add_log("📜 日志已清空")
    
    def is_running(self):
        """检查脚本是否在运行"""
        if self.process is None:
            return False
        return self.process.poll() is None
    
    def stop_script(self):
        """停止脚本"""
        if not self.is_running():
            self.add_log("⚠️ 脚本未在运行")
            return True
        
        try:
            import subprocess
            
            self.add_log("⏹️ 正在停止脚本...")
            self._collecting = False
            
            # 停止日志收集线程
            if self._log_thread and self._log_thread.is_alive():
                self._log_thread.join(timeout=2)
            
            # 终止进程
            if self.process:
                self.process.terminate()
                try:
                    self.process.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    self.process.kill()
                    self.process.wait()
                    self.add_log("⚠️ 脚本被强制终止")
                
                self.process = None
            
            self.add_log("✅ 脚本已停止")
            return True
            
        except Exception as e:
            self.add_log(f"❌ 脚本停止失败: {str(e)}")
            return False
    
    def get_status(self):
        """获取脚本状态"""
        return {
            "is_running": self.is_running(),
            "script_path": self.script_path,
            "pid": self.process.pid if self.process else None,
            "log_count": len(self.script_logs)
        }
    
    def debug_info(self):
        """调试信息"""
        return {
            "process_exists": self.process is not None,
            "process_running": self.is_running(),
            "collecting": self._collecting,
            "log_thread_alive": self._log_thread.is_alive() if self._log_thread else False,
            "log_count": len(self.script_logs),
            "log_file_exists": os.path.exists(self.log_file),
            "last_5_logs": self.script_logs[-5:] if self.script_logs else []
        }

# 配置管理类
class ConfigManager:
    def __init__(self, config_file="trading_config.json"):
        self.config_file = Path(config_file)
        self.config = {}
        self.load_config()
    
    def load_config(self):
        """加载交易配置文件"""
        try:
            if not self.config_file.exists():
                print(f"配置文件不存在: {self.config_file}")
                return self.create_default_config()
            
            with open(self.config_file, 'r', encoding='utf-8') as f:
                self.config = json.load(f)
            
            print(f"✓ 交易配置加载成功: {self.config_file}")
            return True
            
        except json.JSONDecodeError as e:
            print(f"✗ JSON解析错误: {e}")
            return False
        except Exception as e:
            print(f"✗ 读取配置文件错误: {e}")
            return False
    
    def create_default_config(self):
        """创建默认配置"""
        self.config = {
            "okxapikey": "",
            "okxapisecret": "",
            "okxapipassword": "",
            "deepseekapikey": "",
            "symbol": "BTC/USDT:USDT",
            "leverage": 10,
            "timeframe": "15m",
            "test_mode": False,
            "data_points": 96,
            "analysis_periods": {
                "short_term": 20,
                "medium_term": 50,
                "long_term": 96
            },
            "position_management": {
                "enable_intelligent_position": True,
                "base_usdt_amount": 100,
                "high_confidence_multiplier": 1.5,
                "medium_confidence_multiplier": 1.0,
                "low_confidence_multiplier": 0.5,
                "max_position_ratio": 10,
                "trend_strength_multiplier": 1.2
            }
        }
        return self.save_config()
    
    def save_config(self):
        """保存配置到文件"""
        try:
            with open(self.config_file, 'w', encoding='utf-8') as f:
                json.dump(self.config, f, indent=2, ensure_ascii=False)
            
            print(f"✓ 配置文件保存成功: {self.config_file}")
            return True
            
        except Exception as e:
            print(f"✗ 保存配置文件错误: {e}")
            return False
    
    def get(self, key, default=None):
        """安全获取配置值"""
        try:
            keys = key.split('.')
            value = self.config
            
            for k in keys:
                if isinstance(value, dict) and k in value:
                    value = value[k]
                else:
                    return default
            
            return value
            
        except (KeyError, TypeError):
            return default
    
    def set(self, key, value):
        """设置配置值"""
        try:
            keys = key.split('.')
            config_ref = self.config
            
            for k in keys[:-1]:
                if k not in config_ref:
                    config_ref[k] = {}
                config_ref = config_ref[k]
            
            config_ref[keys[-1]] = value
            return True
            
        except Exception as e:
            print(f"设置配置值失败: {e}")
            return False
    
    def update_config(self, new_config):
        """更新整个配置"""
        try:
            # 深度合并配置
            def deep_update(target, source):
                for key, value in source.items():
                    if isinstance(value, dict) and key in target and isinstance(target[key], dict):
                        deep_update(target[key], value)
                    else:
                        target[key] = value
            
            deep_update(self.config, new_config)
            return self.save_config()
        except Exception as e:
            print(f"更新配置失败: {e}")
            return False
    
    def get_position_size(self, confidence_level='medium', trend_strength=1.0):
        """计算仓位大小"""
        base_amount = self.get('position_management.base_usdt_amount', 100)
        
        multiplier_key = f'{confidence_level}_confidence_multiplier'
        confidence_multiplier = self.get(f'position_management.{multiplier_key}', 1.0)
        
        trend_multiplier = self.get('position_management.trend_strength_multiplier', 1.2)
        
        position_size = base_amount * confidence_multiplier
        
        if trend_strength > 1.0:
            position_size *= trend_multiplier
        
        max_ratio = self.get('position_management.max_position_ratio', 10)
        max_position = base_amount * max_ratio
        
        return min(position_size, max_position)
    
    def validate_api_keys(self):
        """验证API密钥是否填写"""
        return {
            "okx_api_key": bool(self.get('okxapikey', '').strip()),
            "okx_api_secret": bool(self.get('okxapisecret', '').strip()),
            "okx_api_password": bool(self.get('okxapipassword', '').strip()),
            "deepseek_api_key": bool(self.get('deepseekapikey', '').strip())
        }

# 创建管理器实例
script_manager = ScriptManager()
config_manager = ConfigManager()

# 工具函数
def hash_password(password):
    """对密码进行SHA256哈希"""
    return hashlib.sha256(password.encode()).hexdigest()

def verify_password(username, password):
    """验证用户名和密码"""
    if username != ADMIN_CONFIG['username']:
        return False
    return hash_password(password) == ADMIN_CONFIG['password_hash']

# 认证路由
@app.route('/')
def index():
    """主页面 - 如果未登录则跳转到登录页"""
    if not session.get('logged_in'):
        return redirect(url_for('login_page'))
    return render_template('index.html')

@app.route('/login')
def login_page():
    """登录页面"""
    if session.get('logged_in'):
        return redirect(url_for('index'))
    return render_template('login.html')

@app.route('/api/login', methods=['POST'])
def login():
    """登录接口"""
    try:
        data = request.get_json()
        if not data:
            return jsonify({"success": False, "error": "请求数据为空"})
            
        username = data.get('username', '').strip()
        password = data.get('password', '')
        
        print(f"登录尝试: 用户名={username}, 密码长度={len(password)}")
        
        if not username or not password:
            return jsonify({"success": False, "error": "用户名和密码不能为空"})
        
        if verify_password(username, password):
            session['logged_in'] = True
            session['username'] = username
            print(f"登录成功: {username}")
            return jsonify({
                "success": True, 
                "message": "登录成功",
                "redirect": url_for('index')
            })
        else:
            print(f"登录失败: 用户名或密码错误")
            return jsonify({"success": False, "error": "用户名或密码错误"})
            
    except Exception as e:
        print(f"登录错误: {str(e)}")
        return jsonify({"success": False, "error": f"登录错误: {str(e)}"})

@app.route('/api/logout', methods=['POST'])
def logout():
    """退出登录"""
    session.clear()
    return jsonify({"success": True, "message": "已退出登录"})

@app.route('/api/auth/status', methods=['GET'])
def auth_status():
    """检查认证状态"""
    return jsonify({
        "logged_in": session.get('logged_in', False),
        "username": session.get('username')
    })

# 脚本管理API - 需要登录
@app.route('/api/script/status', methods=['GET'])
@login_required
def get_script_status():
    """获取脚本状态"""
    try:
        status = script_manager.get_status()
        return jsonify({"success": True, "status": status})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)})

@app.route('/api/script/start', methods=['POST'])
@login_required
def start_script():
    """启动脚本"""
    try:
        # 检查必要的API密钥
        validation = config_manager.validate_api_keys()
        required_keys = ['okx_api_key', 'okx_api_secret', 'okx_api_password', 'deepseek_api_key']
        
        missing_keys = [key for key in required_keys if not validation.get(key)]
        if missing_keys:
            key_names = {
                'okx_api_key': 'OKX API Key',
                'okx_api_secret': 'OKX API Secret',
                'okx_api_password': 'OKX API Password',
                'deepseek_api_key': 'DeepSeek API Key'
            }
            missing_key_names = [key_names.get(key, key) for key in missing_keys]
            return jsonify({
                "success": False,
                "error": f"缺少必要的API密钥: {', '.join(missing_key_names)}"
            })
        
        success = script_manager.start_script()
        return jsonify({
            "success": success, 
            "message": "脚本启动成功" if success else "脚本启动失败"
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e)})

@app.route('/api/script/stop', methods=['POST'])
@login_required
def stop_script():
    """停止脚本"""
    try:
        success = script_manager.stop_script()
        return jsonify({
            "success": success, 
            "message": "脚本停止成功" if success else "脚本停止失败"
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e)})

@app.route('/api/script/logs', methods=['GET'])
@login_required
def get_script_logs():
    """获取脚本日志"""
    try:
        lines = request.args.get('lines', 100, type=int)
        logs = script_manager.get_logs(lines)
        return jsonify({"success": True, "logs": logs})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)})

@app.route('/api/script/logs/clear', methods=['POST'])
@login_required
def clear_script_logs():
    """清空脚本日志"""
    try:
        script_manager.clear_logs()
        return jsonify({"success": True, "message": "日志已清空"})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)})

# 配置管理API - 需要登录
@app.route('/api/config', methods=['GET'])
@login_required
def get_config():
    """获取配置"""
    try:
        return jsonify({"success": True, "config": config_manager.config})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)})

@app.route('/api/config', methods=['POST'])
@login_required
def update_config():
    """更新配置"""
    try:
        new_config = request.get_json()
        
        if not new_config:
            return jsonify({
                "success": False, 
                "error": "配置数据为空"
            })
        
        if config_manager.update_config(new_config):
            return jsonify({
                "success": True, 
                "message": "配置更新成功"
            })
        else:
            return jsonify({
                "success": False, 
                "error": "配置保存失败"
            })
            
    except Exception as e:
        return jsonify({
            "success": False, 
            "error": f"配置更新错误: {str(e)}"
        })

@app.route('/api/config/validate-keys', methods=['GET'])
@login_required
def validate_api_keys():
    """验证API密钥是否填写"""
    try:
        validation = config_manager.validate_api_keys()
        return jsonify({
            "success": True,
            "validation": validation
        })
    except Exception as e:
        return jsonify({
            "success": False,
            "error": f"验证API密钥错误: {str(e)}"
        })

@app.route('/api/config/position-calc', methods=['POST'])
@login_required
def calculate_position():
    """计算仓位大小"""
    try:
        data = request.get_json()
        confidence = data.get('confidence_level', 'medium')
        trend_strength = data.get('trend_strength', 1.0)
        
        # 验证置信度
        if confidence not in ['low', 'medium', 'high']:
            return jsonify({
                "success": False,
                "error": "置信度必须是 low、medium 或 high"
            })
        
        # 验证趋势强度
        try:
            trend_strength = float(trend_strength)
            if trend_strength < 0.5 or trend_strength > 2.0:
                return jsonify({
                    "success": False,
                    "error": "趋势强度必须在 0.5 到 2.0 之间"
                })
        except (ValueError, TypeError):
            return jsonify({
                "success": False,
                "error": "趋势强度必须是数字"
            })
        
        position_size = config_manager.get_position_size(confidence, trend_strength)
        
        return jsonify({
            "success": True,
            "position_size": position_size,
            "confidence_level": confidence,
            "trend_strength": trend_strength
        })
        
    except Exception as e:
        return jsonify({
            "success": False,
            "error": f"仓位计算错误: {str(e)}"
        })

# 健康检查端点
@app.route('/api/health', methods=['GET'])
def health_check():
    """健康检查"""
    return jsonify({
        "status": "healthy",
        "service": "Trading Script Manager",
        "version": "1.0.0"
    })

# 错误处理
@app.errorhandler(404)
def not_found(error):
    return jsonify({"success": False, "error": "接口不存在"}), 404

@app.errorhandler(401)
def unauthorized(error):
    return jsonify({"success": False, "error": "需要登录"}), 401

@app.errorhandler(500)
def internal_error(error):
    return jsonify({"success": False, "error": "服务器内部错误"}), 500

# 静态文件服务
@app.route('/static/<path:filename>')
def static_files(filename):
    """静态文件服务"""
    return send_from_directory('static', filename)

def ensure_directories():
    """确保必要的目录存在"""
    directories = ['templates', 'static']
    for directory in directories:
        os.makedirs(directory, exist_ok=True)
    
    # 检查模板文件是否存在，如果不存在则创建默认模板
    template_file = Path('templates/index.html')
    if not template_file.exists():
        print("⚠️ 模板文件不存在，请确保 templates/index.html 存在")
    
    login_template_file = Path('templates/login.html')
    if not login_template_file.exists():
        print("⚠️ 登录模板文件不存在，请确保 templates/login.html 存在")

def main():
    """主函数"""
    # 确保必要的目录存在
    ensure_directories()
    
    print("=" * 50)
    print("🚀 交易脚本管理器启动中...")
    print("=" * 50)
    print("📝 访问地址: http://localhost:5000")
    # print("🔐 管理员账号: admin")
    # print("🔑 默认密码: admin")
    print("📄 管理脚本: deepseek_ok_带市场情绪+指标版本.py")
    print("⚙️  配置文件: trading_config.json")
    print("⏹️  按 Ctrl+C 停止服务")
    print("=" * 50)
    
    # 显示初始配置状态
    validation = config_manager.validate_api_keys()
    valid_keys = sum(1 for valid in validation.values() if valid)
    total_keys = len(validation)
    print(f"🔑 API密钥状态: {valid_keys}/{total_keys} 已设置")
    
    # 启动Flask应用
    app.run(debug=True, host='0.0.0.0', port=8089, use_reloader=False)

if __name__ == '__main__':
    main()
