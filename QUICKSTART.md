# 快速启动指南

## 第一步：安装依赖

```bash
cd /root/gas/gas-monitor
npm install
```

## 第二步：配置环境变量

```bash
# 复制环境变量模板
cp .env.example .env

# 编辑 .env 文件，修改数据库配置
nano .env
```

示例配置：
```
DB_HOST=localhost
DB_PORT=5432
DB_NAME=cex_data
DB_USER=postgres
DB_PASSWORD=your_password

# 如果需要代理
PROXY_ENABLED=true
PROXY_HOST=127.0.0.1
PROXY_PORT=7890
```

## 第三步：初始化数据库

确保 PostgreSQL 已安装并运行，然后：

```bash
# 创建数据库（如果不存在）
psql -U postgres -c "CREATE DATABASE cex_data;"

# 运行建表脚本
npm run init-db
```

成功后会创建 6 张表：
- gas_records_eth
- gas_records_arb
- gas_records_op
- gas_records_avax
- gas_records_base
- gas_records_bsc

## 第四步：测试单条链（可选）

在正式运行前，可以先测试单条链：

```bash
# 测试 Ethereum
node test.js eth

# 测试 Arbitrum
node test.js arb

# 测试 Optimism
node test.js op
```

## 第五步：运行监控程序

### 🚀 推荐方式：使用 PM2（生产环境）

```bash
# 启动 PM2 守护进程（每 12 秒自动采集一次）
npm run pm2:start

# 查看实时日志
npm run pm2:logs

# 查看进程状态
pm2 status
```

### 或者直接运行（测试用）

```bash
npm start
```

程序会并行采集所有 6 条链的数据并存入数据库。

> 💡 **采集频率**：系统配置为每 12 秒采集一次所有 6 条链的数据  
> 📘 **PM2 详细文档**：参考 [PM2_GUIDE.md](./PM2_GUIDE.md)

## 第六步：查询数据

使用 SQL 查询保存的数据：

```sql
-- 查询 Ethereum 最新数据
SELECT * FROM gas_records_eth 
ORDER BY block_number DESC 
LIMIT 5;

-- 对比 RPC 报价与计算报价
SELECT 
    block_number,
    block_timestamp,
    rpc_gas_price,
    calc_low,
    calc_average,
    calc_fast,
    (rpc_gas_price - calc_average) AS diff
FROM gas_records_eth
ORDER BY block_number DESC
LIMIT 10;
```

## 设置定时任务

如果需要定期采集，可以：

### 方法 1：修改 index.js 启用定时器

在 `index.js` 中取消注释：
```javascript
const interval = 60000; // 60秒
setInterval(mainLoop, interval);
```

### 方法 2：使用 cron

```bash
# 编辑 crontab
crontab -e

# 每分钟执行一次
* * * * * cd /root/gas/gas-monitor && node index.js >> logs/cron.log 2>&1
```

## 常见问题

### 1. 数据库连接失败
- 检查 PostgreSQL 是否运行：`systemctl status postgresql`
- 检查 .env 中的数据库配置是否正确

### 2. RPC 请求失败
- 尝试启用代理（如果在国内）
- 检查网络连接
- RPC 节点可能临时不可用，程序会自动尝试备用节点

### 3. 某些链的数据为空
- 某些链的区块可能没有 EIP-1559 交易（type 0x2）
- 检查该链是否支持 EIP-1559

## 项目结构说明

```
gas-monitor/
├── index.js              # 主程序（数据采集 + 存储）
├── test.js               # 测试工具（不连接数据库）
├── config/
│   ├── chains.js         # 6条链的 RPC 配置
│   └── db.js             # 数据库连接池
├── lib/
│   ├── rpc.js            # RPC 调用封装
│   └── calculator.js     # Gas 价格计算算法
└── scripts/
    └── init_db.js        # 建表脚本
```

## 下一步

- 添加数据可视化（如使用 Grafana）
- 设置告警机制（Gas 价格异常时发送通知）
- 添加 API 接口对外提供数据服务
