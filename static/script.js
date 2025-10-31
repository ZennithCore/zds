// 全局变量
let autoScroll = true;
let autoRefresh = true;
let currentConfig = {};
let passwordsVisible = false;


// DOM 加载完成后执行
document.addEventListener('DOMContentLoaded', function() {
  console.log('🚀 交易脚本管理器初始化...');
  initializeApp();
});

async function initializeApp() {
  try {
    // 检查登录状态
    const authResult = await checkAuth();
    if (!authResult) {
      return;
    }

    bindEvents();
    await loadScriptStatus();
    await loadConfig();
    await loadLogs();
    initTabs();
    await validateApiKeys();
    // 根据自动刷新状态决定是否启动
    if (autoRefresh) {
        startAutoRefresh();
    }

    console.log('✅ 应用初始化完成');
  } catch (error) {
    console.error('应用初始化失败:', error);
  }
}


// 添加认证检查函数
async function checkAuth() {
  try {
    const response = await fetch('/api/auth/status');
    const result = await response.json();

    if (!result.logged_in) {
      // 未登录，跳转到登录页
      window.location.href = '/login';
      return false;
    }
    return true;
  } catch (error) {
    console.error('检查认证状态失败:', error);
    window.location.href = '/login';
    return false;
  }
}


function bindEvents() {
    console.log('🔗 绑定事件...');
    
    // 脚本控制按钮
    const startBtn = document.getElementById('startBtn');
    const stopBtn = document.getElementById('stopBtn');
    const refreshStatusBtn = document.getElementById('refreshStatusBtn');
    const debugBtn = document.getElementById('debugBtn');
    
    if (startBtn) {
        startBtn.addEventListener('click', startScript);
        console.log('✅ 绑定启动按钮');
    } else {
        console.error('❌ 找不到启动按钮');
    }
    
    if (stopBtn) {
        stopBtn.addEventListener('click', stopScript);
        console.log('✅ 绑定停止按钮');
    } else {
        console.error('❌ 找不到停止按钮');
    }
    
    if (refreshStatusBtn) {
        refreshStatusBtn.addEventListener('click', refreshAll);
        console.log('✅ 绑定刷新状态按钮');
    } else {
        console.error('❌ 找不到刷新状态按钮');
    }
    
    if (debugBtn) {
        debugBtn.addEventListener('click', showDebugInfo);
        console.log('✅ 绑定调试按钮');
    }
    
    // 日志控制按钮
    const refreshLogsBtn = document.getElementById('refreshLogsBtn');
    const autoRefreshBtn = document.getElementById('autoRefreshBtn');
    const clearLogsBtn = document.getElementById('clearLogsBtn');
    const autoScrollBtn = document.getElementById('autoScrollBtn');
    const logLines = document.getElementById('logLines');
    
    if (refreshLogsBtn) {
        refreshLogsBtn.addEventListener('click', refreshLogs);
        console.log('✅ 绑定刷新日志按钮');
    } else {
        console.error('❌ 找不到刷新日志按钮');
    }
    
    if (autoRefreshBtn) {
        autoRefreshBtn.addEventListener('click', toggleAutoRefresh);
        console.log('✅ 绑定自动刷新按钮');
    } else {
        console.error('❌ 找不到自动刷新按钮');
    }
    
    if (clearLogsBtn) {
        clearLogsBtn.addEventListener('click', clearLogs);
        console.log('✅ 绑定清空日志按钮');
    } else {
        console.error('❌ 找不到清空日志按钮');
    }
    
    if (autoScrollBtn) {
        autoScrollBtn.addEventListener('click', toggleAutoScroll);
        console.log('✅ 绑定自动滚动按钮');
    } else {
        console.error('❌ 找不到自动滚动按钮');
    }
    
    if (logLines) {
        logLines.addEventListener('change', loadLogs);
        console.log('✅ 绑定日志行数选择');
    } else {
        console.error('❌ 找不到日志行数选择');
    }
    
    // 配置按钮
    const saveConfigBtn = document.getElementById('saveConfigBtn');
    const reloadConfigBtn = document.getElementById('reloadConfigBtn');
    const togglePasswordBtn = document.getElementById('togglePasswordBtn');
    
    if (saveConfigBtn) {
        saveConfigBtn.addEventListener('click', saveConfig);
        console.log('✅ 绑定保存配置按钮');
    } else {
        console.error('❌ 找不到保存配置按钮');
    }
    
    if (reloadConfigBtn) {
        reloadConfigBtn.addEventListener('click', loadConfig);
        console.log('✅ 绑定重新加载按钮');
    } else {
        console.error('❌ 找不到重新加载按钮');
    }
    
    if (togglePasswordBtn) {
        togglePasswordBtn.addEventListener('click', togglePasswordVisibility);
        console.log('✅ 绑定显示密码按钮');
    } else {
        console.error('❌ 找不到显示密码按钮');
    }
    
    // 仓位计算器
    const calculatePositionBtn = document.getElementById('calculatePositionBtn');
    if (calculatePositionBtn) {
        calculatePositionBtn.addEventListener('click', calculatePosition);
        console.log('✅ 绑定计算仓位按钮');
    } else {
        console.error('❌ 找不到计算仓位按钮');
    }
    
    // API验证按钮
    const validateApiBtn = document.getElementById('validateApiBtn');
    if (validateApiBtn) {
        validateApiBtn.addEventListener('click', validateApiKeys);
        console.log('✅ 绑定验证API按钮');
    } else {
        console.error('❌ 找不到验证API按钮');
    }
    
    // 退出按钮
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
        console.log('✅ 绑定退出按钮');
    } else {
        console.error('❌ 找不到退出按钮');
    }
    
    // 标签页切换事件（如果需要）
    const tabBtns = document.querySelectorAll('.tab-btn');
    tabBtns.forEach((btn, index) => {
        btn.addEventListener('click', function() {
            console.log(`📑 切换到标签页: ${this.getAttribute('data-tab')}`);
        });
    });
    
    // 表单输入变化事件（可选，用于实时验证）
    const configForms = ['apiConfigForm', 'basicConfigForm', 'analysisConfigForm', 'positionConfigForm'];
    configForms.forEach(formId => {
        const form = document.getElementById(formId);
        if (form) {
            // 可以在这里添加表单实时验证逻辑
            form.addEventListener('input', function() {
                // console.log(`📝 表单 ${formId} 内容变化`);
            });
        }
    });
    
    // 键盘快捷键（可选）
    document.addEventListener('keydown', function(e) {
        // Ctrl + R 刷新所有
        if (e.ctrlKey && e.key === 'r') {
            e.preventDefault();
            console.log('⌨️ 快捷键: Ctrl+R - 刷新所有');
            refreshAll();
        }
        
        // F5 刷新日志
        if (e.key === 'F5') {
            e.preventDefault();
            console.log('⌨️ 快捷键: F5 - 刷新日志');
            refreshLogs();
        }
    });
    
    console.log('✅ 所有事件绑定完成');
}


function initTabs() {
  const tabBtns = document.querySelectorAll('.tab-btn');

  tabBtns.forEach(btn => {
    btn.addEventListener('click', function() {
      // 移除所有激活状态
      tabBtns.forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach(pane => pane.classList.remove('active'));

      // 添加激活状态
      this.classList.add('active');
      const tabId = this.getAttribute('data-tab') + '-tab';
      const targetPane = document.getElementById(tabId);

      if (targetPane) {
        targetPane.classList.add('active');
      } else {
        console.error('找不到标签页内容:', tabId);
      }
    });
  });

  console.log('✅ 标签页初始化完成');
}

// API 调用函数
async function apiCall(url, options = {}) {
  try {
    const requestOptions = {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      ...options
    };

    // 如果是POST请求且没有body，设置空body
    if ((options.method === 'POST' || options.method === 'PUT') && !options.body) {
      requestOptions.body = '{}';
    }

    console.log(`📡 API调用: ${url}`, requestOptions);

    const response = await fetch(url, requestOptions);

    if (response.status === 401) {
      // 未授权，跳转到登录页
      showNotification('登录已过期，请重新登录', 'error');
      setTimeout(() => {
        window.location.href = '/login';
      }, 2000);
      return { success: false, error: '需要登录' };
    }

    if (!response.ok) {
      throw new Error(`HTTP错误! 状态: ${response.status}`);
    }

    const data = await response.json();
    console.log(`✅ API响应: ${url}`, data);
    return data;

  } catch (error) {
    console.error(`❌ API调用错误 ${url}:`, error);
    showNotification('网络错误: ' + error.message, 'error');
    return { success: false, error: error.message };
  }
}

// 脚本管理函数
async function startScript() {
  console.log('🚀 开始启动脚本...');

  // 禁用按钮防止重复点击
  const startBtn = document.getElementById('startBtn');
  if (!startBtn) {
    showNotification('找不到启动按钮', 'error');
    return;
  }

  startBtn.disabled = true;
  startBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 启动中...';

  try {
    // 先验证API密钥
    const validationResult = await apiCall('/api/config/validate-keys');

    if (!validationResult.success) {
      showNotification('验证API密钥失败: ' + (validationResult.error || '未知错误'), 'error');
      return;
    }

    const validation = validationResult.validation;
    const requiredKeys = ['okx_api_key', 'okx_api_secret', 'okx_api_password', 'deepseek_api_key'];
    const missingKeys = requiredKeys.filter(key => !validation[key]);

    if (missingKeys.length > 0) {
      const keyNames = {
        'okx_api_key': 'OKX API Key',
        'okx_api_secret': 'OKX API Secret',
        'okx_api_password': 'OKX API Password',
        'deepseek_api_key': 'DeepSeek API Key'
      };

      const missingKeyNames = missingKeys.map(key => keyNames[key] || key);
      showNotification(`缺少必要的API密钥: ${missingKeyNames.join(', ')}`, 'error');
      return;
    }

    const result = await apiCall('/api/script/start', {
      method: 'POST'
    });

    if (result.success) {
      showNotification(result.message || '脚本启动成功', 'success');
      // 延迟一下再刷新状态，让后端有时间启动进程
      setTimeout(loadScriptStatus, 2000);
    } else {
      showNotification(result.error || result.message || '脚本启动失败', 'error');
    }

  } catch (error) {
    console.error('启动脚本错误:', error);
    showNotification('启动脚本失败: ' + error.message, 'error');
  } finally {
    // 重新启用按钮
    startBtn.disabled = false;
    startBtn.innerHTML = '<i class="fas fa-play"></i> 启动脚本';
  }
}

async function stopScript() {
  console.log('⏹️ 开始停止脚本...');

  // 禁用按钮防止重复点击
  const stopBtn = document.getElementById('stopBtn');
  if (!stopBtn) {
    showNotification('找不到停止按钮', 'error');
    return;
  }

  stopBtn.disabled = true;
  stopBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 停止中...';

  try {
    const result = await apiCall('/api/script/stop', {
      method: 'POST'
    });

    if (result.success) {
      showNotification(result.message || '脚本停止成功', 'success');
      setTimeout(loadScriptStatus, 1000);
    } else {
      showNotification(result.error || result.message || '脚本停止失败', 'error');
    }

  } catch (error) {
    console.error('停止脚本错误:', error);
    showNotification('停止脚本失败: ' + error.message, 'error');
  } finally {
    // 重新启用按钮
    stopBtn.disabled = false;
    stopBtn.innerHTML = '<i class="fas fa-stop"></i> 停止脚本';
  }
}

async function loadScriptStatus() {
  try {
    console.log('📊 加载脚本状态...');
    const result = await apiCall('/api/script/status');

    if (result.success) {
      updateScriptStatusDisplay(result.status);
    } else {
      console.error('获取脚本状态失败:', result.error);
    }
  } catch (error) {
    console.error('加载脚本状态错误:', error);
  }
}

function updateScriptStatusDisplay(status) {
  const statusElement = document.getElementById('scriptStatus');
  const startBtn = document.getElementById('startBtn');
  const stopBtn = document.getElementById('stopBtn');
  const scriptPath = document.getElementById('scriptPath');
  const logCount = document.getElementById('logCount');

  if (!status) {
    console.error('状态数据为空');
    return;
  }

  if (status.is_running) {
    statusElement.textContent = '运行中';
    statusElement.className = 'status running';
    if (startBtn) startBtn.disabled = true;
    if (stopBtn) stopBtn.disabled = false;
  } else {
    statusElement.textContent = '已停止';
    statusElement.className = 'status stopped';
    if (startBtn) startBtn.disabled = false;
    if (stopBtn) stopBtn.disabled = true;
  }

  if (scriptPath) scriptPath.textContent = status.script_path || 'script.py';
  if (logCount) logCount.textContent = status.log_count || 0;
}

// 配置管理函数
async function loadConfig() {
  try {
    console.log('⚙️ 加载配置...');
    const result = await apiCall('/api/config');

    if (result.success) {
      currentConfig = result.config;
      populateConfigForms(currentConfig);
      showNotification('配置加载成功', 'success');
    } else {
      showNotification('配置加载失败: ' + (result.error || '未知错误'), 'error');
    }
  } catch (error) {
    console.error('加载配置错误:', error);
    showNotification('加载配置失败: ' + error.message, 'error');
  }
}

function populateConfigForms(config) {
  if (!config) {
    console.error('配置数据为空');
    return;
  }

  console.log('📝 填充配置表单...', config);

  // 填充所有表单
  fillForm('apiConfigForm', config);
  fillForm('basicConfigForm', config);
  fillForm('analysisConfigForm', config);
  fillForm('positionConfigForm', config);
}

function fillForm(formId, config) {
  const form = document.getElementById(formId);
  if (!form) {
    console.error('表单不存在:', formId);
    return;
  }

  const inputs = form.querySelectorAll('input, select');
  let filledCount = 0;

  inputs.forEach(input => {
    const fieldName = input.name;
    if (!fieldName) return;

    // 使用点符号访问嵌套属性
    const value = getNestedValue(config, fieldName);

    if (value !== undefined && value !== null) {
      if (input.type === 'checkbox') {
        input.checked = Boolean(value);
        filledCount++;
      } else if (input.type === 'select-one') {
        // 设置select的值
        input.value = String(value);
        filledCount++;
      } else {
        input.value = value;
        filledCount++;
      }
    }
  });

  console.log(`✅ 表单 ${formId} 填充完成，填充了 ${filledCount} 个字段`);
}

// 辅助函数：使用点符号访问嵌套对象属性
function getNestedValue(obj, path) {
  return path.split('.').reduce((current, key) => {
    return current && current[key] !== undefined ? current[key] : undefined;
  }, obj);
}

// 辅助函数：使用点符号设置嵌套对象属性
function setNestedValue(obj, path, value) {
  const keys = path.split('.');
  const lastKey = keys.pop();
  const target = keys.reduce((current, key) => {
    if (!current[key] || typeof current[key] !== 'object') {
      current[key] = {};
    }
    return current[key];
  }, obj);

  target[lastKey] = value;
}

async function saveConfig() {
  try {
    console.log('💾 开始保存配置...');

    // 禁用保存按钮防止重复点击
    const saveBtn = document.getElementById('saveConfigBtn');
    if (!saveBtn) {
      showNotification('找不到保存按钮', 'error');
      return;
    }

    saveBtn.disabled = true;
    saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 保存中...';

    // 从所有表单收集数据
    const newConfig = {};

    // 收集API设置
    collectFormData('apiConfigForm', newConfig);

    // 收集交易设置
    collectFormData('basicConfigForm', newConfig);

    // 收集分析设置
    collectFormData('analysisConfigForm', newConfig);

    // 收集仓位管理设置
    collectFormData('positionConfigForm', newConfig);

    console.log('📦 要保存的配置:', newConfig);

    const result = await apiCall('/api/config', {
      method: 'POST',
      body: JSON.stringify(newConfig)
    });

    if (result.success) {
      showNotification(result.message || '配置保存成功', 'success');
      // 更新当前配置
      currentConfig = { ...currentConfig, ...newConfig };
    } else {
      showNotification('配置保存失败: ' + (result.error || '未知错误'), 'error');
    }

  } catch (error) {
    console.error('保存配置错误:', error);
    showNotification('保存配置失败: ' + error.message, 'error');
  } finally {
    // 重新启用保存按钮
    const saveBtn = document.getElementById('saveConfigBtn');
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.innerHTML = '<i class="fas fa-save"></i> 保存配置';
    }
  }
}

function collectFormData(formId, configObj) {
  const form = document.getElementById(formId);
  if (!form) {
    console.error('表单不存在:', formId);
    return;
  }

  const inputs = form.querySelectorAll('input, select');
  let collectedCount = 0;

  inputs.forEach(input => {
    const fieldName = input.name;
    if (!fieldName) return;

    let value;

    if (input.type === 'checkbox') {
      value = input.checked;
    } else if (input.type === 'select-one') {
      value = input.value;
    } else {
      value = input.value;
    }

    // 转换数据类型
    let finalValue = value;

    // 检查是否是数字
    if (input.type === 'number' && !isNaN(value) && value !== '') {
      finalValue = Number(value);
    }
    // 检查是否是布尔值（对于非checkbox的文本输入）
    else if (value === 'true') {
      finalValue = true;
    } else if (value === 'false') {
      finalValue = false;
    }
    // 对于密码字段，如果为空则不更新
    else if (input.type === 'password' && value === '' && getNestedValue(currentConfig, fieldName)) {
      // 保持原有值，不更新为空
      finalValue = getNestedValue(currentConfig, fieldName);
    }

    setNestedValue(configObj, fieldName, finalValue);
    collectedCount++;
  });

  console.log(`📋 从表单 ${formId} 收集了 ${collectedCount} 个字段`);
}

// API密钥管理函数
async function validateApiKeys() {
  try {
    console.log('🔑 验证API密钥...');

    const validateBtn = document.getElementById('validateApiBtn');
    if (!validateBtn) {
      showNotification('找不到验证按钮', 'error');
      return;
    }

    validateBtn.disabled = true;
    validateBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 验证中...';

    const result = await apiCall('/api/config/validate-keys');

    if (result.success) {
      const validation = result.validation;
      updateApiKeyStatus(validation);
      showNotification('API密钥验证完成', 'success');
    } else {
      showNotification('API密钥验证失败: ' + (result.error || '未知错误'), 'error');
    }

  } catch (error) {
    console.error('验证API密钥错误:', error);
    showNotification('验证API密钥失败: ' + error.message, 'error');
  } finally {
    const validateBtn = document.getElementById('validateApiBtn');
    if (validateBtn) {
      validateBtn.disabled = false;
      validateBtn.innerHTML = '<i class="fas fa-key"></i> 验证API密钥';
    }
  }
}

function updateApiKeyStatus(validation) {
  const statusElement = document.getElementById('apiKeyStatus');
  if (!statusElement) return;

  const allValid = Object.values(validation).every(valid => valid);
  const someValid = Object.values(validation).some(valid => valid);
  const validCount = Object.values(validation).filter(valid => valid).length;
  const totalCount = Object.values(validation).length;

  if (allValid) {
    statusElement.textContent = `全部有效 (${validCount}/${totalCount})`;
    statusElement.className = 'status running';
  } else if (someValid) {
    statusElement.textContent = `部分有效 (${validCount}/${totalCount})`;
    statusElement.className = 'status warning';
  } else {
    statusElement.textContent = `全部缺失 (0/${totalCount})`;
    statusElement.className = 'status stopped';
  }

  // 显示详细的验证结果
  showApiValidationDetails(validation);
}

function showApiValidationDetails(validation) {
  const details = `
        <div style="margin-top: 10px; font-size: 0.9em; text-align: left;">
            <div><strong>🔑 API密钥状态:</strong></div>
            <div>✅ OKX API Key: ${validation.okx_api_key ? '✅ 已设置' : '❌ 未设置'}</div>
            <div>🔒 OKX API Secret: ${validation.okx_api_secret ? '✅ 已设置' : '❌ 未设置'}</div>
            <div>🔐 OKX API Password: ${validation.okx_api_password ? '✅ 已设置' : '❌ 未设置'}</div>
            <div>🤖 DeepSeek API Key: ${validation.deepseek_api_key ? '✅ 已设置' : '❌ 未设置'}</div>
        </div>
    `;

  showNotification('API密钥验证完成' + details, 'info');
}

// 密码显示/隐藏功能
function togglePasswordVisibility() {
  const toggleBtn = document.getElementById('togglePasswordBtn');
  const passwordInputs = document.querySelectorAll('input[type="password"], input[type="text"][name*="api"]');

  passwordsVisible = !passwordsVisible;

  passwordInputs.forEach(input => {
    if (input.name.includes('api')) {
      input.type = passwordsVisible ? 'text' : 'password';
    }
  });

  if (toggleBtn) {
    toggleBtn.innerHTML = passwordsVisible ?
      '<i class="fas fa-eye-slash"></i> 隐藏密码' :
      '<i class="fas fa-eye"></i> 显示密码';
  }

  showNotification(passwordsVisible ? '密码已显示' : '密码已隐藏', 'info');
}

// 仓位计算函数
async function calculatePosition() {
  try {
    const confidence = document.getElementById('calcConfidence');
    const trendStrength = document.getElementById('calcTrend');

    if (!confidence || !trendStrength) {
      showNotification('找不到计算器元素', 'error');
      return;
    }

    const confidenceValue = confidence.value;
    const trendStrengthValue = parseFloat(trendStrength.value) || 1.0;

    console.log(`🧮 计算仓位: 置信度=${confidenceValue}, 趋势强度=${trendStrengthValue}`);

    const result = await apiCall('/api/config/position-calc', {
      method: 'POST',
      body: JSON.stringify({
        confidence_level: confidenceValue,
        trend_strength: trendStrengthValue
      })
    });

    if (result.success) {
      displayPositionResult(result);
    } else {
      showNotification('仓位计算失败: ' + (result.error || '未知错误'), 'error');
    }

  } catch (error) {
    console.error('仓位计算错误:', error);
    showNotification('仓位计算失败: ' + error.message, 'error');
  }
}

function displayPositionResult(result) {
  const container = document.getElementById('positionResult');
  if (!container) return;

  const confidenceText = getConfidenceText(result.confidence_level);

  container.innerHTML = `
        <h3>📊 仓位计算结果</h3>
        <div class="position-details">
            <div><strong>置信度:</strong> ${confidenceText}</div>
            <div><strong>趋势强度:</strong> ${result.trend_strength}x</div>
            <div class="position-value">💰 推荐仓位: ${result.position_size.toFixed(2)} USDT</div>
            <div style="margin-top: 10px; font-size: 0.9em; color: #666;">
                基础金额: ${currentConfig.position_management?.base_usdt_amount || 100} USDT
            </div>
        </div>
    `;
}

function getConfidenceText(level) {
  const levels = {
    'low': '低',
    'medium': '中',
    'high': '高'
  };
  return levels[level] || level;
}


function displayLogs(logs) {
    const logsContainer = document.getElementById('logs');
    if (!logsContainer) {
        console.error('找不到日志容器');
        return;
    }
    
    if (!logs || !Array.isArray(logs)) {
        logsContainer.innerHTML = '<div class="log-line info">暂无日志数据</div>';
        return;
    }
    
    if (logs.length === 0) {
        logsContainer.innerHTML = '<div class="log-line info">暂无日志内容</div>';
        return;
    }
    
    // 保存当前滚动位置
    const wasScrolledToBottom = isScrolledToBottom();
    const currentScrollTop = logsContainer.scrollTop;
    
    // 只更新内容，不重新创建整个容器
    const currentLogs = Array.from(logsContainer.children);
    
    // 如果日志数量相同且内容相同，则不更新（性能优化）
    if (currentLogs.length === logs.length) {
        let allSame = true;
        for (let i = 0; i < logs.length; i++) {
            if (currentLogs[i].textContent !== logs[i]) {
                allSame = false;
                break;
            }
        }
        if (allSame) {
            return; // 内容没有变化，不更新
        }
    }
    
    logsContainer.innerHTML = '';
    
    logs.forEach(log => {
        const logLine = document.createElement('div');
        logLine.className = 'log-line';
        logLine.textContent = log;
        
        // 根据内容添加样式
        applyLogStyle(logLine, log);
        
        logsContainer.appendChild(logLine);
    });
    
    // 恢复滚动位置或滚动到底部
    if (wasScrolledToBottom || autoScroll) {
        setTimeout(() => {
            scrollToBottom();
        }, 100);
    } else {
        // 保持当前位置
        logsContainer.scrollTop = currentScrollTop;
    }
}




function applyLogStyle(logLine, logText) {
  const lowerLog = logText.toLowerCase();

  // 系统日志（带时间戳的）
  if (logText.includes(']')) {
    if (logText.includes('🚀') || logText.includes('启动成功') || logText.includes('开始显示')) {
      logLine.className += ' success';
    } else if (logText.includes('⏹️') || logText.includes('停止') || logText.includes('💤')) {
      logLine.className += ' warning';
    } else if (logText.includes('❌') || logText.includes('失败') || lowerLog.includes('error')) {
      logLine.className += ' error';
    } else if (logText.includes('⚠️') || logText.includes('警告') || lowerLog.includes('warning')) {
      logLine.className += ' warning';
    } else {
      logLine.className += ' info';
    }
  }
  // 脚本输出（不带时间戳的）
  else {
    if (lowerLog.includes('error') || logText.includes('错误') || logText.includes('失败')) {
      logLine.className += ' error';
    } else if (lowerLog.includes('warning') || logText.includes('警告')) {
      logLine.className += ' warning';
    } else if (lowerLog.includes('info') || logText.includes('信息')) {
      logLine.className += ' info';
    } else if (lowerLog.includes('success') || logText.includes('成功') || logText.includes('完成')) {
      logLine.className += ' success';
    } else if (logText.includes('交易') || logText.includes('价格') || logText.includes('买入') || logText.includes('卖出')) {
      logLine.className += ' trading';
    } else {
      logLine.className += ' script-output';
    }
  }
}

function isScrolledToBottom() {
  const logContainer = document.getElementById('logContainer');
  if (!logContainer) return true;

  const threshold = 50; // 像素阈值
  return logContainer.scrollHeight - logContainer.clientHeight <= logContainer.scrollTop + threshold;
}

function scrollToBottom() {
  const logContainer = document.getElementById('logContainer');
  if (logContainer) {
    logContainer.scrollTop = logContainer.scrollHeight;
  }
}

async function clearLogs() {
  if (confirm('确定要清空所有日志吗？此操作不可撤销。')) {
    try {
      const result = await apiCall('/api/script/logs/clear', {
        method: 'POST'
      });

      if (result.success) {
        showNotification(result.message || '日志已清空', 'success');
        loadLogs();
      } else {
        showNotification('清空日志失败: ' + (result.error || '未知错误'), 'error');
      }
    } catch (error) {
      console.error('清空日志错误:', error);
      showNotification('清空日志失败: ' + error.message, 'error');
    }
  }
}

function toggleAutoScroll() {
  autoScroll = !autoScroll;
  const btn = document.getElementById('autoScrollBtn');

  if (btn) {
    if (autoScroll) {
      btn.classList.add('active');
      btn.innerHTML = '<i class="fas fa-arrow-down"></i> 自动滚动';
      // 启用自动滚动时立即滚动到底部
      scrollToBottom();
      showNotification('已启用自动滚动', 'info');
    } else {
      btn.classList.remove('active');
      btn.innerHTML = '<i class="fas fa-times"></i> 停止滚动';
      showNotification('已停止自动滚动', 'info');
    }
  }
}


// 移除自动刷新相关代码，添加手动刷新函数
function refreshLogs() {
  console.log('🔄 手动刷新日志...');
  loadLogs();
}

// 工具函数 - 移除自动刷新
function refreshAll() {
  console.log('🔄 刷新所有数据...');
  loadScriptStatus();
  loadConfig();
  loadLogs();
  validateApiKeys();
}

// 在页面可见时刷新数据
document.addEventListener('visibilitychange', function() {
    if (!document.hidden) {
        console.log('📄 页面变为可见，刷新数据...');
        loadScriptStatus();
        loadLogs();
    }
});


function toggleAutoRefresh() {
    autoRefresh = !autoRefresh;
    const btn = document.getElementById('autoRefreshBtn');
    
    if (btn) {
        if (autoRefresh) {
            btn.classList.add('active');
            btn.innerHTML = '<i class="fas fa-sync-alt"></i> 自动刷新:开';
            showNotification('已开启自动刷新', 'success');
            console.log('✅ 自动刷新已开启');
        } else {
            btn.classList.remove('active');
            btn.innerHTML = '<i class="fas fa-sync-alt"></i> 自动刷新:关';
            showNotification('已关闭自动刷新', 'info');
            console.log('⏹️ 自动刷新已关闭');
        }
    }
    
    // 根据开关状态重新启动或停止自动刷新
    if (autoRefresh) {
        startAutoRefresh();
    } else {
        stopAutoRefresh();
    }
}

refreshInterval = null

// 新增：停止自动刷新函数
function stopAutoRefresh() {
    if (refreshInterval) {
        clearInterval(refreshInterval);
        refreshInterval = null;
        console.log('⏹️ 自动刷新已停止');
    }
}

// 修改 startAutoRefresh 函数，添加状态检查
function startAutoRefresh() {
    // 如果自动刷新已关闭，不启动
    if (!autoRefresh) {
        console.log('⏹️ 自动刷新已关闭，不启动定时器');
        return;
    }
    
  console.log("kaiqi1")
    // 清除现有的定时器
    if (refreshInterval) {
        clearInterval(refreshInterval);
    }
    
    // 启动新的定时器
    refreshInterval = setInterval(async () => {
        if (!autoRefresh) {
            // 如果自动刷新被关闭，停止定时器
            stopAutoRefresh();
            return;
        }
        
        try {
            // 检查脚本状态
            const statusResult = await apiCall('/api/script/status');
            if (statusResult.success) {
                const isRunning = statusResult.status.is_running;
                
                // 更新状态显示
                updateScriptStatusDisplay(statusResult.status);
                
                // 如果脚本正在运行，自动刷新日志
                if (isRunning) {
                    await loadLogs();
                    console.log('🔄 自动刷新日志...');
                } else {
                    console.log('💤 脚本未运行，跳过自动刷新');
                }
            }
        } catch (error) {
            console.error('自动刷新错误:', error);
        }
    }, 2000); // 每2秒刷新一次
    
    console.log('✅ 自动刷新已启动 (2秒间隔)');
}



// 日志管理函数
async function loadLogs() {
  try {
    const logLines = document.getElementById('logLines');
    const lines = logLines ? parseInt(logLines.value) : 100;

    console.log(`📜 加载日志，行数: ${lines}`);

    // 显示加载状态
    const logsContainer = document.getElementById('logs');
    if (logsContainer) {
      logsContainer.innerHTML = '<div class="log-line info">正在加载日志...</div>';
    }

    const result = await apiCall(`/api/script/logs?lines=${lines}`);

    if (result.success) {
      if (result.logs && result.logs.length > 0) {
        console.log(`✅ 收到 ${result.logs.length} 条日志`);
        displayLogs(result.logs);
        showNotification(`已加载 ${result.logs.length} 条日志`, 'success');
      } else {
        console.log('📭 没有收到日志数据');
        displayLogs([]);
        showNotification('暂无日志内容', 'info');
      }
    } else {
      console.error('获取日志失败:', result.error);
      displayLogs([]);
      showNotification('获取日志失败: ' + (result.error || '未知错误'), 'error');
    }
  } catch (error) {
    console.error('加载日志错误:', error);
    displayLogs([]);
    showNotification('加载日志失败: ' + error.message, 'error');
  }
}




// 退出登录函数
async function logout() {
  if (confirm('确定要退出登录吗？')) {
    try {
      const result = await apiCall('/api/logout', {
        method: 'POST'
      });

      if (result.success) {
        showNotification('已退出登录', 'success');
        setTimeout(() => {
          window.location.href = '/login';
        }, 1000);
      } else {
        showNotification('退出登录失败: ' + (result.error || '未知错误'), 'error');
      }
    } catch (error) {
      console.error('退出登录错误:', error);
      showNotification('退出登录失败: ' + error.message, 'error');
    }
  }
}

function showNotification(message, type = 'info') {
  // 移除现有的通知
  const existingNotifications = document.querySelectorAll('.notification');
  existingNotifications.forEach(notification => {
    if (notification.parentElement) {
      notification.remove();
    }
  });

  // 创建通知元素
  const notification = document.createElement('div');
  notification.className = `notification ${type}`;
  notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        background: ${type === 'success' ? '#d4edda' : type === 'error' ? '#f8d7da' : type === 'warning' ? '#fff3cd' : '#d1ecf1'};
        color: ${type === 'success' ? '#155724' : type === 'error' ? '#721c24' : type === 'warning' ? '#856404' : '#0c5460'};
        border: 1px solid ${type === 'success' ? '#c3e6cb' : type === 'error' ? '#f5c6cb' : type === 'warning' ? '#ffeaa7' : '#bee5eb'};
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        z-index: 1000;
        display: flex;
        align-items: center;
        gap: 10px;
        max-width: 500px;
        word-break: break-word;
    `;

  notification.innerHTML = `
        <span>${message}</span>
        <button onclick="this.parentElement.remove()" style="background: none; border: none; font-size: 16px; cursor: pointer; color: inherit;">&times;</button>
    `;

  document.body.appendChild(notification);

  // 3秒后自动移除（信息类通知）
  if (type === 'info') {
    setTimeout(() => {
      if (notification.parentElement) {
        notification.remove();
      }
    }, 5000);
  }
}

// 错误处理
window.addEventListener('error', function(e) {
  console.error('全局错误:', e.error);
  showNotification('发生错误: ' + e.message, 'error');
});

window.addEventListener('unhandledrejection', function(e) {
  console.error('未处理的Promise拒绝:', e.reason);
  showNotification('异步错误: ' + e.reason, 'error');
});

// 页面可见性变化时重新加载数据
document.addEventListener('visibilitychange', function() {
  if (!document.hidden) {
    console.log('📄 页面变为可见，刷新数据...');
    refreshAll();
  }
});

// 导出到全局作用域
window.startScript = startScript;
window.stopScript = stopScript;
window.loadScriptStatus = loadScriptStatus;
window.loadConfig = loadConfig;
window.saveConfig = saveConfig;
window.loadLogs = loadLogs;
window.clearLogs = clearLogs;
window.calculatePosition = calculatePosition;
window.validateApiKeys = validateApiKeys;
window.toggleAutoScroll = toggleAutoScroll;
window.refreshAll = refreshAll;
window.toggleAutoRefresh = toggleAutoRefresh; // 新增
window.togglePasswordVisibility = togglePasswordVisibility;

console.log('🎉 交易脚本管理器前端初始化完成！');
