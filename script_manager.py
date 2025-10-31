# 脚本管理类
class ScriptManager:
    def __init__(self):
        self.process = None
        self.script_logs = []
        self.max_log_lines = 500
        self.script_path = "script.py"
        self._lock = None  # 用于线程安全
    
    def _get_lock(self):
        """获取线程锁"""
        if self._lock is None:
            import threading
            self._lock = threading.Lock()
        return self._lock
    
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
            
            # 启动进程
            self.process = subprocess.Popen(
                ["python", self.script_path],
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                bufsize=1,
                universal_newlines=True,
                encoding='utf-8'
            )
            
            # 启动日志收集线程
            log_thread = threading.Thread(target=self._collect_output, daemon=True)
            log_thread.start()
            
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
    
    def stop_script(self):
        """停止脚本"""
        if not self.is_running():
            self.add_log("⚠️ 脚本未在运行")
            return True
        
        try:
            import subprocess
            
            self.add_log("⏹️ 正在停止脚本...")
            
            # 尝试优雅终止
            self.process.terminate()
            try:
                self.process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                # 强制终止
                self.process.kill()
                self.process.wait()
                self.add_log("⚠️ 脚本被强制终止")
            
            self.process = None
            self.add_log("✅ 脚本已停止")
            return True
            
        except Exception as e:
            self.add_log(f"❌ 脚本停止失败: {str(e)}")
            return False
    
    def _collect_output(self):
        """收集脚本输出 - 改进版本"""
        import time
        import select
        
        while self.process and self.process.poll() is None:
            try:
                # 使用select来非阻塞读取输出
                if select.select([self.process.stdout], [], [], 0.1)[0]:
                    line = self.process.stdout.readline()
                    if line:
                        # 直接添加脚本输出，不添加额外的时间戳
                        cleaned_line = line.strip()
                        if cleaned_line:  # 只添加非空行
                            self.add_script_output(cleaned_line)
                
                # 短暂休眠避免CPU占用过高
                time.sleep(0.01)
                
            except Exception as e:
                self.add_log(f"📜 日志收集错误: {str(e)}")
                break
        
        # 读取剩余的输出
        if self.process:
            try:
                remaining_output, _ = self.process.communicate(timeout=1)
                if remaining_output:
                    for line in remaining_output.splitlines():
                        cleaned_line = line.strip()
                        if cleaned_line:
                            self.add_script_output(cleaned_line)
            except:
                pass
            
            return_code = self.process.poll()
            status_msg = f"💤 脚本进程已结束，返回值: {return_code}"
            self.add_log(status_msg)
            self.process = None
    
    def add_script_output(self, message):
        """添加脚本输出（不带时间戳）"""
        with self._get_lock():
            self.script_logs.append(message)
            
            # 限制日志长度
            if len(self.script_logs) > self.max_log_lines:
                self.script_logs = self.script_logs[-self.max_log_lines:]
    
    def add_log(self, message):
        """添加系统日志（带时间戳）"""
        import time
        timestamp = time.strftime("%H:%M:%S")
        log_entry = f"[{timestamp}] {message}"
        
        with self._get_lock():
            self.script_logs.append(log_entry)
            
            # 限制日志长度
            if len(self.script_logs) > self.max_log_lines:
                self.script_logs = self.script_logs[-self.max_log_lines:]
    
    def get_logs(self, lines=100):
        """获取日志 - 线程安全版本"""
        with self._get_lock():
            return self.script_logs[-lines:] if self.script_logs else []
    
    def clear_logs(self):
        """清空日志"""
        with self._get_lock():
            self.script_logs = []
            self.add_log("📜 日志已清空")
    
    def is_running(self):
        """检查脚本是否在运行"""
        if self.process is None:
            return False
        return self.process.poll() is None
    
    def get_status(self):
        """获取脚本状态"""
        return {
            "is_running": self.is_running(),
            "script_path": self.script_path,
            "pid": self.process.pid if self.process else None,
            "log_count": len(self.script_logs)
        }
