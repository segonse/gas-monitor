import fetch from "node-fetch";
import { HttpsProxyAgent } from "https-proxy-agent";
import dotenv from "dotenv";

dotenv.config();

// 代理配置（从环境变量读取）
const PROXY_CONFIG = {
  enabled: process.env.PROXY_ENABLED === "true",
  host: process.env.PROXY_HOST || "127.0.0.1",
  port: process.env.PROXY_PORT || 7890,
};

/**
 * 通用 RPC 调用函数（支持多 RPC 备用 + 代理）
 * @param {string} method - RPC 方法名
 * @param {Array} params - 参数数组
 * @param {Object} chainConfig - 链配置对象
 * @returns {Promise<any>} - RPC 结果
 */
export async function callRPC(method, params, chainConfig) {
  const payload = { jsonrpc: "2.0", id: 1, method, params };

  const fetchOptions = {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10000),
  };

  // 如果启用代理，配置 agent
  if (PROXY_CONFIG.enabled) {
    const proxyUrl = `http://${PROXY_CONFIG.host}:${PROXY_CONFIG.port}`;
    const agent = new HttpsProxyAgent(proxyUrl);
    fetchOptions.agent = agent;
  }

  // 轮询所有 RPC 节点
  for (const url of chainConfig.rpcs) {
    try {
      const res = await fetch(url, fetchOptions);
      const j = await res.json();
      if (j && j.result !== undefined) {
        return j.result;
      }
    } catch (error) {
      // 静默失败，尝试下一个 RPC
      continue;
    }
  }

  throw new Error(`所有 ${chainConfig.name} RPC 节点均失败`);
}

/**
 * 获取指定区块的详细信息
 * @param {string|number} blockNumber - 区块号（hex 或 'latest'）
 * @param {boolean} fullTx - 是否包含完整交易信息
 * @param {Object} chainConfig - 链配置
 * @returns {Promise<Object>} - 区块对象
 */
export async function getBlock(blockNumber, fullTx, chainConfig) {
  const blockParam =
    blockNumber === "latest" ? "latest" : `0x${blockNumber.toString(16)}`;
  return await callRPC("eth_getBlockByNumber", [blockParam, fullTx], chainConfig);
}

/**
 * 获取标准 Gas Price（eth_gasPrice）
 * @param {Object} chainConfig - 链配置
 * @returns {Promise<string>} - Gas Price (hex)
 */
export async function getGasPrice(chainConfig) {
  return await callRPC("eth_gasPrice", [], chainConfig);
}

/**
 * 获取最新区块号
 * @param {Object} chainConfig - 链配置
 * @returns {Promise<number>} - 区块号
 */
export async function getLatestBlockNumber(chainConfig) {
  const hex = await callRPC("eth_blockNumber", [], chainConfig);
  return parseInt(hex, 16);
}

/**
 * 批量并行获取多个区块
 * @param {number} startBlock - 起始区块号
 * @param {number} count - 区块数量
 * @param {Object} chainConfig - 链配置
 * @returns {Promise<Array>} - 区块数组
 */
export async function getBatchBlocks(startBlock, count, chainConfig) {
  const promises = [];
  for (let i = 0; i < count; i++) {
    const blockNum = startBlock - count + i + 1;
    promises.push(getBlock(blockNum, true, chainConfig));
  }
  return await Promise.all(promises);
}
