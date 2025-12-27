import { CHAIN_CONFIGS } from "./config/chains.js";
import { getBlock, getGasPrice, getLatestBlockNumber } from "./lib/rpc.js";
import { calculateGasPrices } from "./lib/calculator.js";

/**
 * 测试单条链的功能（不连接数据库）
 */
async function testChain(chainKey) {
  const config = CHAIN_CONFIGS[chainKey];
  
  console.log("╔════════════════════════════════════════════════════════════╗");
  console.log(`║  测试链: ${config.name.padEnd(48)} ║`);
  console.log("╚════════════════════════════════════════════════════════════╝\n");

  try {
    // 1. 测试获取最新区块
    console.log("📦 测试获取最新区块...");
    const latestBlock = await getBlock("latest", false, config);
    const blockNum = parseInt(latestBlock.number, 16);
    const blockTimestamp = new Date(parseInt(latestBlock.timestamp, 16) * 1000);
    console.log(`   ✅ 区块号: ${blockNum}`);
    console.log(`   ✅ 时间戳: ${blockTimestamp.toISOString()}\n`);

    // 2. 测试 eth_gasPrice
    console.log("💰 测试 eth_gasPrice...");
    const gasPriceHex = await getGasPrice(config);
    const gasPrice = parseInt(gasPriceHex, 16) / 1e9;
    console.log(`   ✅ Gas Price: ${gasPrice.toFixed(6)} Gwei\n`);

    // 3. 测试三档计算
    console.log("📊 测试三档 Gas 价格计算（20个区块）...");
    const calculated = await calculateGasPrices(blockNum, config);
    console.log(`   ✅ Base Fee:  ${calculated.baseFee.toFixed(6)} Gwei`);
    console.log(`   ✅ Low:       ${calculated.low.toFixed(6)} Gwei`);
    console.log(`   ✅ Average:   ${calculated.average.toFixed(6)} Gwei`);
    console.log(`   ✅ Fast:      ${calculated.fast.toFixed(6)} Gwei`);
    console.log(`   📈 统计:`);
    console.log(`      总交易: ${calculated.stats.totalTxs}`);
    console.log(`      有效交易: ${calculated.stats.filteredTxs}`);
    console.log(`      分析区块数: ${calculated.stats.blocksAnalyzed}\n`);

    // 4. 对比分析
    console.log("🔍 对比分析:");
    const diff = gasPrice - calculated.average;
    const diffPct = (diff / calculated.average) * 100;
    console.log(`   eth_gasPrice 与 Average 的差异:`);
    console.log(`   ${gasPrice.toFixed(6)} - ${calculated.average.toFixed(6)} = ${diff.toFixed(6)} Gwei`);
    console.log(`   百分比: ${diffPct > 0 ? '+' : ''}${diffPct.toFixed(2)}%\n`);

    console.log("════════════════════════════════════════════════════════════");
    console.log(`✅ ${config.name} 测试完成！`);
    console.log("════════════════════════════════════════════════════════════\n");

  } catch (error) {
    console.error(`❌ ${config.name} 测试失败:`, error.message);
  }
}

// 主程序
const testChainKey = process.argv[2] || "eth";

if (!CHAIN_CONFIGS[testChainKey]) {
  console.error(`❌ 不支持的链: ${testChainKey}`);
  console.log(`\n支持的链: ${Object.keys(CHAIN_CONFIGS).join(", ")}`);
  console.log(`\n使用方法: node test.js [链名称]`);
  console.log(`示例:`);
  console.log(`  node test.js eth`);
  console.log(`  node test.js arb`);
  console.log(`  node test.js op\n`);
  process.exit(1);
}

testChain(testChainKey);
