import { getBatchBlocks } from "./rpc.js";

// 计算器配置
const CONFIG = {
  blockCount: 20, // 采样区块数量
  maxPriorityFee: 1e18, // 异常值过滤阈值（极大值暂不过滤）
  minTxSamples: 60, // 每个区块采样最便宜的 N 笔交易
  percentiles: {
    low: 8, // Low 使用 8% 百分位
    average: 25, // Average 使用 25% 百分位
    fast: 30, // Fast 使用 30% 百分位
  },
};

/**
 * 计算百分位数
 * @param {Array<number>} arr - 数值数组
 * @param {number} p - 百分位（0-100）
 * @returns {number} - 百分位值
 */
function percentile(arr, p) {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const index = (p / 100) * (sorted.length - 1);
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  const weight = index - lower;
  return sorted[lower] * (1 - weight) + sorted[upper] * weight;
}

/**
 * 核心算法：计算三档 Gas 价格
 * @param {number} targetBlockNumber - 锚点区块号（最新区块）
 * @param {Object} chainConfig - 链配置
 * @returns {Promise<Object>} - { low, average, fast, baseFee, blockNumber }
 */
export async function calculateGasPrices(targetBlockNumber, chainConfig) {
  // 1. 获取历史区块数据（从 targetBlock 向前回溯 20 个）
  const startBlock = targetBlockNumber - CONFIG.blockCount + 1;
  const blocks = await getBatchBlocks(targetBlockNumber, CONFIG.blockCount, chainConfig);

  // 2. 存储每个区块的值
  const blockValues = {
    minFees: [], // 每个区块最便宜的交易（用于 Low/Average）
    fastPercentiles: [], // 每个区块的 Fast 百分位
  };

  let totalTxs = 0;
  let filteredTxs = 0;

  // 3. 分析每个区块
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];

    if (!block || !block.transactions || block.transactions.length === 0) {
      continue;
    }

    const txs = block.transactions;
    totalTxs += txs.length;
    const priorityFees = [];

    // 收集所有交易的 Priority Fee，并过滤异常值
    for (const tx of txs) {
      if (tx.type === "0x2" && tx.maxPriorityFeePerGas) {
        const priorityFee = parseInt(tx.maxPriorityFeePerGas, 16) / 1e9;

        // 异常值过滤：只保留 <= maxPriorityFee 的交易
        if (priorityFee <= CONFIG.maxPriorityFee) {
          priorityFees.push(priorityFee);
        }
      }
    }

    filteredTxs += priorityFees.length;

    if (priorityFees.length === 0) {
      continue;
    }

    // 对当前区块的 Priority Fees 排序
    const sortedFees = [...priorityFees].sort((a, b) => a - b);

    // 1. 获取最便宜的 N 笔交易（用于 Low/Average）
    const cheapest = sortedFees.slice(0, CONFIG.minTxSamples);
    blockValues.minFees.push(...cheapest);

    // 2. 计算 Fast 档位的百分位
    const fastP = percentile(sortedFees, CONFIG.percentiles.fast);
    blockValues.fastPercentiles.push(fastP);
  }

  // 4. 获取当前 Base Fee（从最新区块）
  const latestBlock = blocks[blocks.length - 1];
  const baseFee = parseInt(latestBlock.baseFeePerGas || "0x0", 16) / 1e9;

  // 5. 计算 Priority Fee
  // Low/Average: 使用所有最便宜交易的百分位
  const sortedMinFees = [...blockValues.minFees].sort((a, b) => a - b);
  const lowPriority = percentile(sortedMinFees, CONFIG.percentiles.low);
  const avgPriority = percentile(sortedMinFees, CONFIG.percentiles.average);

  // Fast: 使用每个区块 Fast 百分位的平均值
  const fastPriority =
    blockValues.fastPercentiles.length > 0
      ? blockValues.fastPercentiles.reduce((a, b) => a + b, 0) / blockValues.fastPercentiles.length
      : 0;

  // 6. 返回结果（单位：Gwei）
  return {
    baseFee: baseFee,
    low: baseFee + lowPriority,
    average: baseFee + avgPriority,
    fast: baseFee + fastPriority,
    priorityFees: {
      low: lowPriority,
      average: avgPriority,
      fast: fastPriority,
    },
    stats: {
      totalTxs,
      filteredTxs,
      blocksAnalyzed: blocks.length,
      samplesUsed: sortedMinFees.length,
    },
  };
}
