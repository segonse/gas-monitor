# Gas Monitor - 多链 Gas 价格监控系统

一个基于 Node.js + PostgreSQL 的多链区块链 Gas 价格监控系统，支持 6 条主流区块链。

## 功能特性

- 🔗 支持 6 条主流区块链：Ethereum, Arbitrum, Optimism, Avalanche, Base, BSC
- 📊 双重报价机制：
  - 标准 RPC 报价（`eth_gasPrice`）
  - 三档自定义算法报价（Low/Average/Fast）
- 🎯 数据一致性：所有数据锚定在同一个区块高度
- 💾 PostgreSQL 持久化存储
- 🔄 支持多 RPC 备用节点自动切换
- 🌐 支持代理配置

## 技术架构

### 核心算法

**三档计算算法**（基于 Etherscan 风格）：
- **Low（慢速）**：采样最近 20 个区块中最便宜的交易，取 8% 百分位
- **Average（标准）**：采样最近 20 个区块中最便宜的交易，取 35% 百分位
- **Fast（快速）**：计算每个区块的 30% 百分位，然后求平均

**数据一致性保证**：
1. 首先获取最新区块号 N（锚点）
2. 调用 `eth_gasPrice` 获取标准报价
3. 基于区块 N 向前回溯 20 个区块计算三档价格
4. 将所有数据以区块 N 为主键存入数据库

### 目录结构

```
gas-monitor/
├── package.json           # 依赖配置
├── .env.example           # 环境变量模板
├── README.md              # 说明文档
├── index.js               # 主程序入口
├── config/
│   ├── chains.js          # 6条链的 RPC 配置
│   └── db.js              # 数据库连接池
├── lib/
│   ├── rpc.js             # RPC 工具函数
│   └── calculator.js      # Gas 价格计算算法
└── scripts/
    └── init_db.js         # 数据库初始化脚本
```

## 快速开始

### 1. 安装依赖

```bash
cd gas-monitor
npm install
```

### 2. 配置环境变量

```bash
cp .env.example .env
# 编辑 .env 文件，填入数据库配置
```

### 3. 初始化数据库

```bash
npm run init-db
```

这将在 PostgreSQL 数据库 `cex_data` 中创建 6 张表：
- `gas_records_eth`
- `gas_records_arb`
- `gas_records_op`
- `gas_records_avax`
- `gas_records_base`
- `gas_records_bsc`

### 4. 运行监控程序

#### 方式一：直接运行（测试用）
```bash
npm start
```

#### 方式二：使用 PM2（生产环境推荐）
```bash
# 启动 PM2 守护进程（每 12 秒自动采集）
npm run pm2:start

# 查看实时日志
npm run pm2:logs

# 停止服务
npm run pm2:stop

# 重启服务
npm run pm2:restart
```

> 📘 详细的 PM2 使用说明请参考 [PM2_GUIDE.md](./PM2_GUIDE.md)

## 数据库表结构

```sql
CREATE TABLE gas_records_chain_name (
    block_number BIGINT PRIMARY KEY,       -- 区块号
    block_timestamp TIMESTAMP NOT NULL,    -- 区块时间戳
    
    -- 标准 RPC 报价
    rpc_gas_price NUMERIC(30, 9),          -- eth_gasPrice (Gwei)
    
    -- 三档计算报价
    calc_low NUMERIC(30, 9),               -- 慢速 (Gwei)
    calc_average NUMERIC(30, 9),           -- 标准 (Gwei)
    calc_fast NUMERIC(30, 9),              -- 快速 (Gwei)
    
    -- 补充信息
    base_fee NUMERIC(30, 9),               -- Base Fee (Gwei)
    created_at TIMESTAMP DEFAULT NOW()     -- 记录入库时间
);
```

## 配置说明

### 链配置 (config/chains.js)

每条链包含：
- `name`: 链名称
- `table`: 数据库表名
- `rpcs`: RPC 节点列表（支持自动故障转移）

### 代理配置 (.env)

如果需要通过代理访问 RPC 节点：
```
PROXY_ENABLED=true
PROXY_HOST=127.0.0.1
PROXY_PORT=7890
```

## 高级使用

### 定时任务

在 `index.js` 中取消注释以下代码启用定时采集：

```javascript
const interval = 60000; // 60秒
setInterval(mainLoop, interval);
```

### 查询最新数据

```sql
-- 查询 Ethereum 最新 Gas 价格
SELECT 
    block_number,
    block_timestamp,
    rpc_gas_price,
    calc_low,
    calc_average,
    calc_fast
FROM gas_records_eth
ORDER BY block_number DESC
LIMIT 1;
```

### 数据对比分析

```sql
-- 对比标准报价与计算报价的差异
SELECT 
    block_number,
    rpc_gas_price,
    calc_average,
    (rpc_gas_price - calc_average) AS diff,
    ROUND(((rpc_gas_price - calc_average) / calc_average * 100)::numeric, 2) AS diff_pct
FROM gas_records_eth
ORDER BY block_number DESC
LIMIT 20;
```

## 依赖项

- **pg**: PostgreSQL 客户端
- **node-fetch**: HTTP 请求库
- **https-proxy-agent**: 代理支持
- **dotenv**: 环境变量管理

## 注意事项

1. **RPC 请求频率**：每次运行会对每条链发起约 20+ 个 RPC 请求，建议控制调用频率避免被限速
2. **数据库性能**：建议定期清理历史数据或使用分区表
3. **区块一致性**：由于网络延迟，不同链的"最新区块"可能存在时间差
4. **代理配置**：如果无法直接访问公共 RPC，请启用代理

## 许可证

MIT
