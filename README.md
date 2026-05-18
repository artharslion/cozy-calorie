# Cozy卡路里 🐻🍎

> 治愈系饮食记录微信小程序 — 和可爱的你一起，温柔对待每一餐

## 项目结构

```
cozy-calorie/
├── app.json              # 小程序配置 (路由、窗口、TabBar)
├── app.js                # 全局入口 (数据管理、存储恢复)
├── app.wxss              # 全局样式 (OtterLife设计系统)
├── pages/
│   ├── setup/            # 欢迎与热量缺口初始化
│   ├── dashboard/        # 首页看板 (热量/饮水/体重)
│   ├── diet/             # 饮食记录 (搜索/收藏/餐次管理)
│   └── trends/           # 数据趋势 (体重图表/历史)
├── components/
│   ├── food-card/        # 食物记录卡片
│   ├── water-tracker/    # 饮水追踪器
│   └── progress-bar/     # 热量进度环
├── utils/
│   ├── calorie.js        # 热量计算 (BMR/TDEE/缺口)
│   ├── storage.js        # 本地存储 CRUD
│   └── food-search.js    # 食物搜索与数据管理
└── data/
    ├── food-database.js  # 食物数据库 (含示例数据)
    └── import-script.js  # 数据导入脚本
```

## 核心功能

### 🎯 热量管理
- 基于 Mifflin-St Jeor 公式计算 BMR
- 根据活动强度自动计算 TDEE
- 个性化每日热量目标和缺口

### 🍽️ 饮食记录
- 按餐次分类 (早餐/午餐/晚餐/加餐)
- 食物搜索 (支持中文名称匹配)
- 营养成分自动计算 (蛋白质/脂肪/碳水)
- 收藏常吃食物
- 快速复制昨天饮食

### 💧 饮水追踪
- 可视化水杯进度
- 250ml 递增记录
- 每日目标 2000ml

### ⚖️ 体重趋势
- Canvas 2D 原生图表
- 历史记录列表
- 减重进度统计

## 导入食物数据库

1. 下载食物数据：
```bash
git clone https://github.com/Sanotsu/china-food-composition-data.git temp
cp temp/json_data_vision_251206_Qwen2-5-VL-72B-Instruct/*.json data/raw/
rm -rf temp
```

2. 运行导入脚本：
```bash
node data/import-script.js
```

3. 在微信开发者工具中打开项目，数据将自动加载。

## 设计系统 (OtterLife App 真实色系)

| 用途 | 颜色 | 色值 |
|------|------|------|
| 背景 | 浅绿渐变 | `#E8F5E9 → #F5F7FA` |
| 主色 | 清新绿 | `#22C55E` |
| 强调 | 橙色 | `#F59E0B` |
| 碳水 | 蓝色 | `#3B82F6` |
| 文字 | 深黑 | `#1A1A1A` |
| 次要文字 | 灰色 | `#6B7280` |
| 卡片 | 白色 + 极柔阴影 | `0 2px 8px rgba(0,0,0,0.06)` |

- **圆角**: 16-20rpx (卡片)、999px (按钮)
- **渐变**: 绿(#4ADE80) → 深绿(#22C55E)
- **特色**: 3D 食物图标、FAB 悬浮按钮、水獭吉祥物
- **字体**: PingFang SC / Microsoft YaHei
- **风格**: OtterLife — 清新绿色 + 渐变背景 + 温暖可爱
