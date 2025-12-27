import { pool, closePool } from "./config/db.js";
import { CHAIN_CONFIGS, SUPPORTED_CHAINS } from "./config/chains.js";
import { getBlock, getGasPrice } from "./lib/rpc.js";
import { calculateGasPrices } from "./lib/calculator.js";

/**
 * 检查数据库中是否已存在指定区块的记录
 * @param {string} tableName - 表名
 * @param {number} blockNumber - 区块号
 * @returns {Promise<boolean>} - 是否存在
 */
async function checkBlockExists(tableName, blockNumber) {
  const result = await pool.query(
    `SELECT 1 FROM ${tableName} WHERE block_number = $1 LIMIT 1`,
    [blockNumber]
  );
  return result.rows.length > 0;
}

/**
 * 插入 Gas 记录到数据库
 * @param {string} tableName - 表名
 * @param {Object} record - 记录对象
 */
async function insertGasRecord(tableName, record) {
  const query = `
    INSERT INTO ${tableName} (
      block_number, block_timestamp, rpc_gas_price,
      calc_low, calc_average, calc_fast, base_fee
    ) VALUES ($1, $2, $3, $4, $5, $6, $7)
    ON CONFLICT (block_number) DO NOTHING
  `;

  const values = [
    record.block_number,
    record.block_timestamp,
    record.rpc_gas_price,
    record.calc_low,
    record.calc_average,
    record.calc_fast,
    record.base_fee,
  ];

  await pool.query(query, values);
}

/**
 * 处理单条链的 Gas 数据采集
 * @param {string} chainKey - 链标识符（如 'eth'）
 */
async function processChain(chainKey) {
  const config = CHAIN_CONFIGS[chainKey];
  console.log(`\n🔗 [${config.name}] 开始采集...`);

  try {
    // 1. 获取锚点区块（最新区块）
    const latestBlock = await getBlock("latest", false, config);
    const blockNum = parseInt(latestBlock.number, 16);
    const blockTimestamp = new Date(parseInt(latestBlock.timestamp, 16) * 1000);

    console.log(`   📦 最新区块: ${blockNum} (${blockTimestamp.toISOString()})`);

    // 2. 检查数据库是否已存在该区块
    const exists = await checkBlockExists(config.table, blockNum);
    if (exists) {
      console.log(`   ⚠️  区块 ${blockNum} 已存在，跳过`);
      return;
    }

    // 3. 并行获取数据：标准 eth_gasPrice + 三档计算
    console.log(`   ⚡ 获取 Gas 数据...`);
    const [stdGasPriceHex, calculatedData] = await Promise.all([
      getGasPrice(config),
      calculateGasPrices(blockNum, config),
    ]);

    // 4. 格式化数据（转换为 Gwei）
    const rpcGasPrice = parseInt(stdGasPriceHex, 16) / 1e9;

    const record = {
      block_number: blockNum,
      block_timestamp: blockTimestamp,
      rpc_gas_price: rpcGasPrice,
      calc_low: calculatedData.low,
      calc_average: calculatedData.average,
      calc_fast: calculatedData.fast,
      base_fee: calculatedData.baseFee,
    };

    // 5. 存入数据库
    await insertGasRecord(config.table, record);

    // 6. 输出结果
    console.log(`   💰 eth_gasPrice:     ${rpcGasPrice.toFixed(6)} Gwei`);
    console.log(`   📊 计算三档:`);
    console.log(`      Low:     ${calculatedData.low.toFixed(6)} Gwei`);
    console.log(`      Average: ${calculatedData.average.toFixed(6)} Gwei`);
    console.log(`      Fast:    ${calculatedData.fast.toFixed(6)} Gwei`);
    console.log(`   ✅ 已保存到 ${config.table}`);

  } catch (error) {
    console.error(`   ❌ [${config.name}] 错误: ${error.message}`);
  }
}

/**
 * 主循环：并行处理所有链
 */
async function mainLoop() {
  console.log("╔════════════════════════════════════════════════════════════╗");
  console.log("║        Gas Monitor - 多链 Gas 价格监控系统                 ║");
  console.log("╚════════════════════════════════════════════════════════════╝");
  console.log(`📅 启动时间: ${new Date().toISOString()}`);
  console.log(`🔗 监控链: ${SUPPORTED_CHAINS.join(", ")}\n`);

  try {
    // 并行处理所有链
    await Promise.all(SUPPORTED_CHAINS.map((chain) => processChain(chain)));

    console.log("\n════════════════════════════════════════════════════════════");
    console.log("✅ 本轮采集完成！");
    console.log("════════════════════════════════════════════════════════════\n");

  } catch (error) {
    console.error("❌ 主循环错误:", error);
  }
}

/**
 * 启动监控系统
 */
async function start() {
  console.log("🚀 Gas Monitor 启动中...\n");

  try {
    // 测试数据库连接
    await pool.query("SELECT NOW()");
    console.log("✅ 数据库连接成功\n");

    // 立即执行一次
    await mainLoop();

    // 设置定时任务（每 12 秒执行一次）
    const interval = 12000; // 12秒
    console.log(`⏰ 设置定时任务，间隔: ${interval / 1000}秒\n`);
    setInterval(async () => {
      try {
        await mainLoop();
      } catch (error) {
        console.error("❌ 定时任务执行错误:", error);
      }
    }, interval);

  } catch (error) {
    console.error("❌ 启动失败:", error);
    process.exit(1);
  }
}

// 优雅关闭处理
process.on("SIGINT", async () => {
  console.log("\n\n🛑 收到关闭信号，正在清理资源...");
  await closePool();
  console.log("👋 程序已退出\n");
  process.exit(0);
});

process.on("SIGTERM", async () => {
  console.log("\n\n🛑 收到终止信号，正在清理资源...");
  await closePool();
  console.log("👋 程序已退出\n");
  process.exit(0);
});

// 启动程序
start();
