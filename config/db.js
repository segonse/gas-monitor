import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

const { Pool } = pg;

// 数据库连接池配置
export const pool = new Pool({
  host: process.env.DB_HOST || "localhost",
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || "cex_data",
  user: process.env.DB_USER || "postgres",
  password: process.env.DB_PASSWORD || "",
  max: 20, // 连接池最大连接数
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

// 测试连接
pool.on("connect", () => {
  console.log("✅ 数据库连接池已建立");
});

pool.on("error", (err) => {
  console.error("❌ 数据库连接池错误:", err);
  process.exit(-1);
});

// 优雅关闭
export async function closePool() {
  await pool.end();
  console.log("🔒 数据库连接池已关闭");
}
