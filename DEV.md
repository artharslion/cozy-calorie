# Cozy卡路里 — 开发文档

## 项目概览

微信小程序原生开发（WXML / WXSS / JS），OtterLife 治愈系饮食记录。

### 技术栈
- 原生 WXML + WXSS + JavaScript（ES5 兼容，避免 `const`/`let`/箭头函数等在小程序中不稳定）
- 本地存储：`wx.StorageSync` 系列
- AI 识别：智谱 GLM-4-Flash（免费），直调 HTTP API
- 食物数据库：1657 种中国食物（来自 Sanotsu/china-food-composition-data）

---

## 目录结构

```
├── app.js              # 入口：存储恢复、食物数据库初始化
├── app.json            # 路由 + TabBar + 窗口配置
├── app.wxss            # 全局设计系统（CSS 变量、通用组件样式）
├── project.config.json # IDE 配置 + 云函数根目录
├── sitemap.json
│
├── pages/
│   ├── setup/          # 初始化页（3步：性别→身体数据→目标）
│   ├── dashboard/      # 首页看板（热量/饮水/运动/体重/餐次）
│   ├── diet/           # 饮食记录（分类浏览 + AI 识别 + 营养分析）
│   └── trends/         # 趋势页（Canvas 体重图 + 历史）
│
├── components/
│   ├── food-card/      # 食物记录卡片
│   ├── water-tracker/  # 饮水追踪
│   └── progress-bar/   # 热量进度环
│
├── utils/
│   ├── calorie.js      # 热量计算（BMR/TDEE/缺口）
│   ├── storage.js      # 本地存储 CRUD 封装
│   ├── food-search.js  # 食物搜索 + 数据加载
│   └── ai-food-parser.js # AI 食物解析 + 运动热量估算
│
└── data/
    ├── food-database.js # 食物数据库（1657种，module.exports 数组）
    └── import-script.js # Node.js 导入脚本（处理 GitHub 原始 JSON）
```

---

## 设计系统

### 色盘

| 变量 | 值 | 用途 |
|------|----|------|
| `--color-bg` | `#F5F7FA` | 页面背景 |
| `--color-card` | `#FFFFFF` | 卡片背景 |
| `--color-primary` | `#22C55E` | 主色（绿） |
| `--color-accent` | `#F59E0B` | 强调（橙） |
| `--color-blue` | `#3B82F6` | 碳水/水 |
| `--color-text` | `#1A1A1A` | 主文字 |
| `--color-text-secondary` | `#6B7280` | 次要文字 |
| `--color-border` | `#E5E7EB` | 边框 |
| `--color-danger` | `#EF4444` | 危险/删除 |

### 圆角 & 阴影

| 变量 | 值 |
|------|-----|
| `--radius-lg` | `20rpx`（卡片） |
| `--radius-xl` | `24rpx` |
| `--radius-full` | `999px`（胶囊按钮） |
| `--shadow` | `0 2px 8px rgba(0,0,0,0.06)` |
| `--shadow-fab` | `0 4px 16px rgba(34,197,94,0.3)`（FAB 绿色光晕） |

### 页面背景渐变

`app.wxss` 中 `page` 选择器设置了 `var(--color-bg-gradient)`，值是 `linear-gradient(180deg, #E8F5E9, #F5F7FA 30%, #F5F7FA)`。各页面可通过覆盖 `background` 自定义。

---

## 数据流

### 用户配置流

```
setup 页 → calorie.calculateAll(profile)
         → app.saveUserProfile(profile, goals)
         → wx.setStorageSync('userProfile', ...)
         → wx.setStorageSync('calorieGoals', { bmr, tdee, dailyDeficit, dailyTarget })
         → wx.reLaunch → dashboard
```

### 每日记录结构

```js
// Storage key: "record_YYYY-MM-DD"
{
  date: "2026-05-19",
  foods: [
    { id, foodName, foodCode, weight, energy, protein, fat, carbs, mealType, time }
  ],
  water: 500,        // 毫升
  weight: 65.5,      // kg
  exercises: [
    { id, name, duration, calories, time }
  ]
}
```

### 热量计算链

```
Mifflin-St Jeor → BMR
BMR × 活动系数 → TDEE
(当前体重 - 目标体重) × 7700 / (周数 × 7) → 每日缺口
TDEE - 每日缺口 → 每日目标（≥ 安全下限 1200/1500）
```

---

## 关键模块 API

### storage.js

```js
// 每日记录
getDayRecord(date) → record
saveDayRecord(date, record)

// 饮食
addFoodToDate(date, mealType, foodItem)
removeFoodFromDate(date, foodId)
getDayTotalCalories(date)
getMealCaloriesSummary(date) → { breakfast, lunch, dinner, snack }

// 饮水
addWater(date, amount) → newTotal
getWater(date) → ml

// 体重
setWeight(date, weight)
getWeight(date) → kg

// 运动
addExercise(date, { name, duration, calories })
getExerciseCalories(date) → kcal
getExercises(date) → [...]

// 历史
getHistorySummary(limit) → [{ date, weight, calories, water, foodCount }]
copyDayRecord(fromDate, toDate)

// 食物数据库
getFoodDatabase() → []  // 自动从 bundled 数据加载
getFavorites() → []
toggleFavorite(food) → bool  // true=已收藏
```

### calorie.js

```js
calculateAll({ gender, age, height, currentWeight, targetWeight, activityLevel, targetWeeks })
  → { bmr, tdee, dailyDeficit, dailyTarget, totalDeficit, weightLoss }

calculateFoodNutrition(foodData, weightGrams)
  → { energy, protein, fat, carbs, fiber }
```

### ai-food-parser.js

```js
// 配置（改这里）
AI_CONFIG = { provider: 'zhipu', apiKey: 'xxx', model: 'glm-4-flash' }

parseFoodText(userInput, mealType) → Promise<[{ name, weight, meal, energy, protein, fat, carbs }]>
estimateExerciseCalories(desc, weightKg) → Promise<calories>
```

**前置条件**：微信公众平台 → 服务器域名 → 加 `https://open.bigmodel.cn`

---

## 常见坑

### 1. WXML 内联样式不支持 CSS 变量

```xml
<!-- ❌ 微信不认 -->
style="background: var(--color-primary)"

<!-- ✅ 硬编码 -->
style="background: #22C55E"
```

### 2. `require()` 必须放模块顶层

```js
// ✅ 正确
var foodData = require('../data/food-database.js');
function loadData() { return foodData; }

// ❌ 函数内 require 会在编译时静态分析失败
function loadData() { return require('../data/food-database.js'); }
```

### 3. 弹窗用 mask + content 分离模式

```xml
<!-- ✅ 点 mask 关闭，点 content 不关闭 -->
<view class="overlay {{show ? 'show' : ''}}">
  <view class="overlay-mask" bindtap="onClose"></view>
  <view class="overlay-content">
    <!-- 输入框不会触发关闭 -->
  </view>
</view>

<!-- ❌ catchtap="" 空字符串部分设备不生效 -->
<view bindtap="onClose">
  <view catchtap="">...</view>
</view>
```

### 4. `const`/`let`/箭头函数在低版本基础库可能报错

项目已统一使用 `var` + `function(){}`，ES6 转 ES5 由 `project.config.json` 中 `"es6": true` 处理。

### 5. `conic-gradient` 在内联 style 中 + 数据绑定可能编译失败

进度环使用 `style="background: conic-gradient(#22C55E {{deg}}deg, #E5E7EB {{deg}}deg 360deg)"` 已验证可用（基础库 ≥ 2.11.1），但要注意：
- 不能用 `var(--color-*)`，必须硬编码颜色
- 度数值必须来自 data binding，不能是字符串拼接

### 6. 页面间 WXSS 不共享

每个页面的 `.wxss` 只对当前页面生效。`setup.wxss` 中的 `.stepper-row` 在 `dashboard.wxml` 中无效，需要各自定义。

### 7. 编辑 app.js 注意

`app.js` 的 `App({})` 对象中不允许有重复的 key（如两个 `onLaunch`），后者会覆盖前者。

---

## 后续开发建议

### AI 相关
- 目前 API Key 硬编码在 `utils/ai-food-parser.js`，后续可改为云函数代理或服务端中转
- 可接入更多 AI 平台：DeepSeek（推荐）、通义千问

### 食物数据库
- 运行 `node data/import-script.js` 重新生成 `food-database.js`
- 支持增量更新：新食物自动去重合并到现有数据库

### Canvas 图表
- `trends.js` 中 `drawWeightChart()` 使用原生 Canvas 2D API
- 如需更复杂图表，可引入 `@antv/wx-f2`

### 运动模块
- 目前仅记录名称+时长+AI估算热量
- 可扩展：运动类型预设、历史运动统计、周/月运动报告
