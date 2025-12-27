# PM2 部署指南

本项目已配置为使用 PM2 进行进程管理，每 **12 秒** 自动采集一次所有 6 条链的 Gas 数据。

## 快速开始

### 1. 安装依赖（包含 PM2）

```bash
cd /root/gas/gas-monitor
npm install
```

### 2. 配置环境变量

```bash
cp .env.example .env
nano .env  # 修改数据库配置
```

### 3. 初始化数据库

```bash
npm run init-db
```

### 4. 启动 PM2 监控

```bash
npm run pm2:start
```

## PM2 常用命令

### 启动和停止

```bash
# 启动服务
npm run pm2:start

# 停止服务
npm run pm2:stop

# 重启服务
npm run pm2:restart

# 删除服务
npm run pm2:delete
```

### 监控和日志

```bash
# 查看实时日志
npm run pm2:logs

# 或者直接使用 pm2 命令
pm2 logs gas-monitor

# 查看实时监控面板
npm run pm2:monit

# 查看进程状态
pm2 status

# 查看详细信息
pm2 show gas-monitor
```

### 清空日志

```bash
pm2 flush gas-monitor
```

## 配置说明

### ecosystem.config.cjs

```javascript
{
  name: "gas-monitor",              // 进程名称
  script: "./index.js",             // 入口文件
  instances: 1,                     // 单实例运行
  exec_mode: "fork",                // fork 模式
  autorestart: true,                // 自动重启
  max_memory_restart: "500M",       // 内存超过 500M 自动重启
  error_file: "./logs/error.log",   // 错误日志
  out_file: "./logs/out.log",       // 输出日志
  min_uptime: "10s",                // 最小运行时间
  max_restarts: 10,                 // 最大重启次数
  restart_delay: 4000,              // 重启延迟 4 秒
}
```

### 采集间隔配置

采集间隔在 `index.js` 中配置：

```javascript
const interval = 12000; // 12秒
```

如需修改间隔，编辑此行后重启服务：
```bash
npm run pm2:restart
```

## 日志管理

### 日志文件位置

- **标准输出**: `./logs/out.log`
- **错误输出**: `./logs/error.log`

### 查看日志

```bash
# 实时查看最后 100 行
pm2 logs gas-monitor --lines 100

# 只看错误日志
pm2 logs gas-monitor --err

# 只看标准输出
pm2 logs gas-monitor --out
```

### 日志轮转（推荐）

安装 PM2 日志轮转模块：

```bash
pm2 install pm2-logrotate

# 配置日志轮转
pm2 set pm2-logrotate:max_size 50M
pm2 set pm2-logrotate:retain 7
pm2 set pm2-logrotate:compress true
```

## 开机自启动

### 保存 PM2 配置

```bash
pm2 save
```

### 生成启动脚本

```bash
pm2 startup

# 按照提示执行输出的命令，例如：
# sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u youruser --hp /home/youruser
```

### 测试重启

```bash
sudo reboot
# 重启后检查
pm2 list
```

## 监控指标

### 实时监控面板

```bash
pm2 monit
```

显示信息：
- CPU 使用率
- 内存使用量
- 运行时长
- 重启次数
- 实时日志

### Web 监控（可选）

安装 PM2 Plus（付费服务）或使用 `pm2-web`：

```bash
npm install -g pm2-web
pm2-web --config pm2-web-config.json
```

## 故障排查

### 1. 服务无法启动

```bash
# 查看详细错误
pm2 logs gas-monitor --err --lines 50

# 检查配置文件
cat ecosystem.config.js

# 测试直接运行
node index.js
```

### 2. 频繁重启

```bash
# 查看重启历史
pm2 show gas-monitor

# 可能原因：
# - 数据库连接失败
# - 内存溢出
# - RPC 请求超时
```

### 3. 内存泄漏

```bash
# 监控内存使用
pm2 monit

# 降低内存限制触发重启
# 编辑 ecosystem.config.js
max_memory_restart: "300M"
```

### 4. 数据库连接池耗尽

检查 `config/db.js` 中的连接池配置：
```javascript
max: 20, // 连接池最大连接数
```

## 性能优化建议

### 1. 调整采集间隔

如果 12 秒太频繁，可以调整为 30 秒或 60 秒：

```javascript
// index.js
const interval = 30000; // 30秒
```

### 2. 分批采集

如果并行采集 6 条链压力大，可以改为分批：

```javascript
// 修改 mainLoop 函数
for (const chain of SUPPORTED_CHAINS) {
  await processChain(chain);
  await new Promise(resolve => setTimeout(resolve, 2000)); // 间隔 2 秒
}
```

### 3. RPC 请求优化

- 使用付费 RPC 节点（如 Alchemy, Infura）
- 启用本地缓存
- 减少 `blockCount`（如改为 10 个区块）

## 数据验证

### 检查数据是否正常写入

```sql
-- 查询最近 5 分钟的数据
SELECT 
    'eth' as chain,
    COUNT(*) as records,
    MAX(block_timestamp) as latest_time
FROM gas_records_eth
WHERE created_at > NOW() - INTERVAL '5 minutes'
UNION ALL
SELECT 'arb', COUNT(*), MAX(block_timestamp)
FROM gas_records_arb
WHERE created_at > NOW() - INTERVAL '5 minutes'
-- ... 其他链
;
```

### 检查采集频率

```bash
# 查看最近的日志，确认每 12 秒执行一次
pm2 logs gas-monitor --lines 50
```

## 常见问题

**Q: 如何临时停止采集？**
```bash
npm run pm2:stop
```

**Q: 如何更改配置后生效？**
```bash
npm run pm2:restart
```

**Q: 如何完全卸载？**
```bash
npm run pm2:delete
pm2 save --force
```

**Q: 如何查看历史数据采集情况？**
```sql
SELECT 
    DATE_TRUNC('hour', created_at) as hour,
    COUNT(*) as records
FROM gas_records_eth
WHERE created_at > NOW() - INTERVAL '24 hours'
GROUP BY hour
ORDER BY hour DESC;
```

## 维护建议

1. **定期清理日志**（如果未启用日志轮转）
   ```bash
   pm2 flush gas-monitor
   ```

2. **定期备份数据库**
   ```bash
   pg_dump -U postgres cex_data > backup_$(date +%Y%m%d).sql
   ```

3. **监控磁盘空间**
   ```bash
   df -h
   du -sh /root/gas/gas-monitor/logs
   ```

4. **定期检查进程状态**
   ```bash
   pm2 status
   ```
