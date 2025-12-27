import { pool, closePool } from "../config/db.js";
import { CHAIN_CONFIGS } from "../config/chains.js";

// 表结构 SQL（参数化表名）
const createTableSQL = (tableName) => `
CREATE TABLE IF NOT EXISTS ${tableName} (
    block_number BIGINT PRIMARY KEY,
    block_timestamp TIMESTAMP NOT NULL,
    
    -- 标准 RPC 报价
    rpc_gas_price NUMERIC(30, 9),
    
    -- 三档计算报价
    calc_low NUMERIC(30, 9),
    calc_average NUMERIC(30, 9),
    calc_fast NUMERIC(30, 9),
    
    -- 补充信息
    base_fee NUMERIC(30, 9),
    created_at TIMESTAMP DEFAULT NOW()
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_${tableName}_timestamp 
    ON ${tableName}(block_timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_${tableName}_created 
    ON ${tableName}(created_at DESC);
`;

async function initDatabase() {
  console.log("╔════════════════════════════════════════════════════════════╗");
  console.log("║         Gas Monitor - 数据库初始化脚本                     ║");
  console.log("╚════════════════════════════════════════════════════════════╝\n");

  try {
    const client = await pool.connect();
    console.log("🔗 数据库连接成功\n");

    // 为每条链创建表
    for (const [chainKey, config] of Object.entries(CHAIN_CONFIGS)) {
      console.log(`📊 创建表: ${config.table} (${config.name})`);
      await client.query(createTableSQL(config.table));
      console.log(`   ✅ ${config.table} 创建完成\n`);
    }

    client.release();
    console.log("════════════════════════════════════════════════════════════");
    console.log("✅ 所有表创建完成！");
    console.log("════════════════════════════════════════════════════════════\n");

    // 显示已创建的表
    console.log("📋 已创建的表:");
    Object.values(CHAIN_CONFIGS).forEach((config) => {
      console.log(`   • ${config.table}`);
    });
    console.log("");

  } catch (error) {
    console.error("❌ 数据库初始化失败:", error);
    process.exit(1);
  } finally {
    await closePool();
  }
}

// 执行初始化
initDatabase();
