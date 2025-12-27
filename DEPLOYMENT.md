# 📦 部署清单

## ✅ PM2 配置已完成

项目已配置为使用 PM2 进程管理器，**每 12 秒自动采集一次**所有 6 条链的 Gas 数据。

## 🚀 快速启动

### 方法一：使用启动脚本（推荐）

```bash
cd /root/gas/gas-monitor
chmod +x start.sh
./start.sh
```

### 方法二：手动启动

```bash
cd /root/gas/gas-monitor

# 1. 确保已安装依赖
npm install

# 2. 配置环境变量（首次运行）
cp .env.example .env
nano .env  # 修改数据库配置

# 3. 初始化数据库（首次运行）
npm run init-db

# 4. 启动 PM2
npm run pm2:start
```

## 📋 核心配置

### 采集间隔：12 秒
位置：`index.js` 第 144 行
```javascript
const interval = 12000; // 12秒
```

### 支持的链（6条）
- ✅ Ethereum (eth)
- ✅ Arbitrum (arb)  
- ✅ Optimism (op)
- ✅ Avalanche (avax)
- ✅ Base
- ✅ BSC

### 数据库表（6张）
- gas_records_eth
- gas_records_arb
- gas_records_op
- gas_records_avax
- gas_records_base
- gas_records_bsc

## 🔧 PM2 管理命令

```bash
# 查看状态
pm2 status

# 查看实时日志
npm run pm2:logs
# 或
pm2 logs gas-monitor

# 停止服务
npm run pm2:stop

# 重启服务
npm run pm2:restart

# 删除服务
npm run pm2:delete

# 实时监控面板
npm run pm2:monit
```

## 📊 验证运行状态

### 1. 检查 PM2 进程

```bash
pm2 status
```

期望输出：
```
┌────┬────────────────┬─────────┬─────────┬─────────┬──────────┐
│ id │ name           │ status  │ restart │ uptime  │ cpu      │
├────┼────────────────┼─────────┼─────────┼─────────┼──────────┤
│ 0  │ gas-monitor    │ online  │ 0       │ 5m      │ 2%       │
└────┴────────────────┴─────────┴─────────┴─────────┴──────────┘
```

### 2. 查看日志输出

```bash
pm2 logs gas-monitor --lines 20
```

应该看到类似输出：
```
🔗 [Ethereum] 开始采集...
   📦 最新区块: 18234567
   💰 eth_gasPrice: 15.234567 Gwei
   ✅ 已保存到 gas_records_eth

🔗 [Arbitrum] 开始采集...
...
```

### 3. 查询数据库

```sql
-- 查询最近 1 分钟的采集记录
SELECT 
    'eth' as chain, COUNT(*) as records
FROM gas_records_eth
WHERE created_at > NOW() - INTERVAL '1 minute'
UNION ALL
SELECT 'arb', COUNT(*) FROM gas_records_arb
WHERE created_at > NOW() - INTERVAL '1 minute'
-- ... 其他链
;
```

期望结果：每条链应该有 5 条记录（1分钟 / 12秒 ≈ 5）

## 🔐 环境变量配置

`.env` 文件必需配置：

```bash
# 数据库配置（必填）
DB_HOST=localhost
DB_PORT=5432
DB_NAME=cex_data
DB_USER=postgres
DB_PASSWORD=your_password

# 代理配置（可选，用于访问公共 RPC）
PROXY_ENABLED=false
PROXY_HOST=127.0.0.1
PROXY_PORT=7890
```

## 🗂️ 日志文件位置

- **标准输出**: `./logs/out.log`
- **错误输出**: `./logs/error.log`

## 📈 性能预估

### 单次采集

- **链数量**: 6 条
- **每链区块数**: 20 个
- **总 RPC 请求**: ~126 次（6 × 21）
- **耗时**: 约 5-10 秒（取决于网络）

### 12 秒间隔

- **每小时采集次数**: 300 次（3600 / 12）
- **每天采集次数**: 7200 次
- **每天数据库新增行数**: 43200 行（7200 × 6）

### 存储估算

- **单行大小**: 约 200 字节
- **每天数据量**: 约 8.6 MB
- **每月数据量**: 约 260 MB
- **每年数据量**: 约 3.1 GB

## ⚠️ 注意事项

### 1. RPC 限流

公共 RPC 节点可能有速率限制：
- 考虑使用付费节点（Alchemy, Infura）
- 或调整采集间隔为 30 秒

### 2. 数据库维护

建议定期清理历史数据：
```sql
-- 删除 30 天前的数据
DELETE FROM gas_records_eth 
WHERE created_at < NOW() - INTERVAL '30 days';
```

### 3. 内存监控

PM2 配置了内存限制（500M），超过会自动重启：
```javascript
max_memory_restart: "500M"
```

### 4. 日志管理

启用 PM2 日志轮转（推荐）：
```bash
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 50M
pm2 set pm2-logrotate:retain 7
```

## 🔄 开机自启动

### 保存 PM2 配置

```bash
pm2 save
```

### 生成启动脚本

```bash
pm2 startup
# 按提示执行输出的命令
```

### 验证

```bash
sudo reboot
# 重启后
pm2 list
```

## 📚 相关文档

- [README.md](./README.md) - 完整技术文档
- [QUICKSTART.md](./QUICKSTART.md) - 快速启动指南
- [PM2_GUIDE.md](./PM2_GUIDE.md) - PM2 详细使用说明

## 🆘 故障排查

### 问题 1: PM2 启动失败

```bash
# 查看详细错误
pm2 logs gas-monitor --err

# 测试直接运行
node index.js
```

### 问题 2: 数据库连接失败

```bash
# 检查 PostgreSQL 状态
systemctl status postgresql

# 测试连接
psql -U postgres -d cex_data -c "SELECT NOW();"
```

### 问题 3: RPC 请求失败

```bash
# 测试单条链
node test.js eth

# 启用代理（如果在国内）
# 编辑 .env
PROXY_ENABLED=true
```

## ✨ 系统就绪

配置完成后，系统将：

- ✅ 每 12 秒自动采集 6 条链的 Gas 数据
- ✅ 对比标准 RPC 报价与三档计算报价
- ✅ 将数据持久化到 PostgreSQL
- ✅ 通过 PM2 守护进程运行，自动重启
- ✅ 输出详细日志便于监控和调试

**开始使用：`npm run pm2:start`** 🚀
