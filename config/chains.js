// 多链 RPC 配置（6条链）
export const CHAIN_CONFIGS = {
  eth: {
    name: "Ethereum",
    table: "gas_records_eth",
    rpcs: [
      "https://ethereum.publicnode.com",
      "https://eth.llamarpc.com",
      "https://cloudflare-eth.com",
      "https://1rpc.io/eth",
      "https://rpc.ankr.com/eth",
    ],
  },
  arb: {
    name: "Arbitrum",
    table: "gas_records_arb",
    rpcs: [
      "https://arbitrum.llamarpc.com",
      "https://arb1.arbitrum.io/rpc",
      "https://1rpc.io/arb",
      "https://rpc.ankr.com/arbitrum",
      "https://arbitrum-one.publicnode.com",
    ],
  },
  op: {
    name: "Optimism",
    table: "gas_records_op",
    rpcs: [
      "https://optimism.llamarpc.com",
      "https://mainnet.optimism.io",
      "https://1rpc.io/op",
      "https://rpc.ankr.com/optimism",
      "https://optimism.publicnode.com",
    ],
  },
  avax: {
    name: "Avalanche",
    table: "gas_records_avax",
    rpcs: [
      "https://api.avax.network/ext/bc/C/rpc",
      "https://avalanche.public-rpc.com",
      "https://1rpc.io/avax/c",
      "https://rpc.ankr.com/avalanche",
      "https://avalanche-c-chain.publicnode.com",
    ],
  },
  base: {
    name: "Base",
    table: "gas_records_base",
    rpcs: [
      "https://mainnet.base.org",
      "https://base.llamarpc.com",
      "https://1rpc.io/base",
      "https://base.publicnode.com",
      "https://base-rpc.publicnode.com",
    ],
  },
  bsc: {
    name: "BSC",
    table: "gas_records_bsc",
    rpcs: [
      "https://bsc-dataseed.binance.org",
      "https://bsc.publicnode.com",
      "https://1rpc.io/bnb",
      "https://rpc.ankr.com/bsc",
      "https://bsc-dataseed1.defibit.io",
    ],
  },
};

// 所有支持的链列表
export const SUPPORTED_CHAINS = Object.keys(CHAIN_CONFIGS);
