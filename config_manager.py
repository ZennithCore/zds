import json
import os
from pathlib import Path
from typing import Dict, Any, Optional

class ConfigManager:
    def __init__(self, config_file: str = "trading_config.json"):
        self.config_file = Path(config_file)
        self.config: Dict[str, Any] = {}
        self.load_config()
    
    def load_config(self) -> bool:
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
    
    def create_default_config(self) -> bool:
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
    
    def save_config(self) -> bool:
        """保存配置到文件"""
        try:
            with open(self.config_file, 'w', encoding='utf-8') as f:
                json.dump(self.config, f, indent=2, ensure_ascii=False)
            
            print(f"✓ 配置文件保存成功: {self.config_file}")
            return True
            
        except Exception as e:
            print(f"✗ 保存配置文件错误: {e}")
            return False
    
    def get(self, key: str, default: Any = None) -> Any:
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
    
    def set(self, key: str, value: Any) -> bool:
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
    
    def update_config(self, new_config: Dict[str, Any]) -> bool:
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
    
    def get_position_size(self, confidence_level: str = 'medium', trend_strength: float = 1.0) -> float:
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
    
    def validate_api_keys(self) -> Dict[str, bool]:
        """验证API密钥是否填写"""
        return {
            "okx_api_key": bool(self.get('okxapikey', '').strip()),
            "okx_api_secret": bool(self.get('okxapisecret', '').strip()),
            "okx_api_password": bool(self.get('okxapipassword', '').strip()),
            "deepseek_api_key": bool(self.get('deepseekapikey', '').strip())
        }
