#!/bin/bash

echo "╔════════════════════════════════════════════════════════════╗"
echo "║     Gas Monitor - 一键启动脚本                             ║"
echo "╚════════════════════════════════════════════════════════════╝"
echo ""

# 检查是否已安装依赖
if [ ! -d "node_modules" ]; then
    echo "📦 未检测到 node_modules，正在安装依赖..."
    npm install
    echo ""
fi

# 检查 .env 文件
if [ ! -f ".env" ]; then
    echo "⚠️  未找到 .env 文件，正在从模板创建..."
    cp .env.example .env
    echo "✅ 已创建 .env 文件，请编辑数据库配置后重新运行"
    echo ""
    echo "编辑命令: nano .env"
    exit 1
fi

# 检查 PM2 是否已安装
if ! command -v pm2 &> /dev/null; then
    echo "⚠️  PM2 未全局安装，使用本地 PM2..."
    npx pm2 start ecosystem.config.cjs
else
    echo "🚀 启动 PM2 守护进程..."
    pm2 start ecosystem.config.cjs
fi

echo ""
echo "════════════════════════════════════════════════════════════"
echo "✅ Gas Monitor 已启动！"
echo "════════════════════════════════════════════════════════════"
echo ""
echo "📋 常用命令:"
echo "  查看日志:   npm run pm2:logs"
echo "  查看状态:   pm2 status"
echo "  停止服务:   npm run pm2:stop"
echo "  重启服务:   npm run pm2:restart"
echo ""
