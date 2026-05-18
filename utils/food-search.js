/**
 * 食物搜索工具模块
 * 支持中文名称搜索、分类筛选、收藏管理
 */

// 预置食物数据库（编译时加载，不在函数内 require）
var bundledFoodData = null;
try {
  bundledFoodData = require('../data/food-database.js');
} catch (e) {
  bundledFoodData = null;
}

/**
 * 搜索食物数据库
 * @param {Array}  database - 食物数据库数组
 * @param {string} query - 搜索关键词 (支持中文、拼音首字母)
 * @param {Object} options - 搜索选项
 * @param {number} options.limit - 最大返回数 (默认 20)
 * @param {string} options.category - 分类筛选 (可选)
 * @returns {Array} 匹配的食物列表 (按相关度排序)
 */
function searchFoods(database, query, options = {}) {
  const { limit = 20, category } = options;
  if (!query || !database || !database.length) return [];

  const q = query.trim().toLowerCase();
  const results = [];

  for (const food of database) {
    // 分类筛选
    if (category && food.category !== category) continue;

    const name = (food.foodName || '').toLowerCase();
    let score = 0;

    // 精确匹配 (最高优先级)
    if (name === q) {
      score = 100;
    }
    // 以关键词开头
    else if (name.startsWith(q)) {
      score = 80;
    }
    // 包含所有字符 (顺序匹配)
    else if (containsInOrder(name, q)) {
      score = 60;
    }
    // 模糊包含
    else if (name.includes(q)) {
      score = 40;
    }
    // 拼音首字母匹配 (简单实现：取每个字的首字符)
    else if (matchPinyinInitials(name, q)) {
      score = 30;
    }
    // 部分字符匹配
    else {
      const matchCount = countMatchingChars(name, q);
      if (matchCount >= q.length * 0.6) {
        score = 20 + matchCount;
      } else {
        continue;
      }
    }

    // 收藏的食物加分
    if (food.isFavorite) score += 10;
    // 常用食物加分 (可扩展)
    if (food.useCount) score += Math.min(food.useCount, 5);

    results.push({ food, score });
  }

  // 按相关度排序
  results.sort((a, b) => b.score - a.score);

  return results.slice(0, limit).map(r => r.food);
}

/**
 * 判断字符串是否按顺序包含所有查询字符
 */
function containsInOrder(str, query) {
  let qi = 0;
  for (let i = 0; i < str.length && qi < query.length; i++) {
    if (str[i] === query[qi]) qi++;
  }
  return qi === query.length;
}

/**
 * 简单拼音首字母匹配
 * 提取中文名称中每个字的"模拟首字母"进行匹配
 * 注：这是一个简化实现，完整的拼音匹配需要引入拼音库
 */
function matchPinyinInitials(name, query) {
  // 提取中文字符并尝试匹配
  // 简化：直接将中文字符作为单字处理
  const chars = name.replace(/[^\u4e00-\u9fa5]/g, '');
  if (chars.length < query.length) return false;

  // 简单的包含匹配
  return chars.includes(query);
}

/**
 * 计算目标字符串中包含查询字符的数量
 */
function countMatchingChars(str, query) {
  let count = 0;
  const strSet = new Set(str.split(''));
  for (const ch of query) {
    if (strSet.has(ch)) count++;
  }
  return count;
}

// ==================== 数据加载 ====================

/**
 * 从本地存储加载食物数据库
 * 如果不存在，尝试从预置数据文件加载
 */
function loadFoodDatabase() {
  var database = wx.getStorageSync('foodDatabase');
  
  if ((!database || database.length === 0) && bundledFoodData && bundledFoodData.length > 0) {
    database = bundledFoodData;
    wx.setStorageSync('foodDatabase', database);
  }

  return database || [];
}

/**
 * 导入食物数据 (从 JSON 数组)
 * @param {Array} rawData - 原始食物数据数组
 * @param {Function} onProgress - 进度回调 (current, total)
 * @returns {number} 导入的食物数量
 */
function importFoodData(rawData, onProgress) {
  if (!rawData || !rawData.length) return 0;

  const processed = rawData.map((item, index) => {
    // 提取分类 (从 foodCode 推断或使用默认值)
    const category = item.category || getCategoryFromCode(item.foodCode) || '其他';

    return {
      foodCode: item.foodCode || '',
      foodName: item.foodName || '',
      category: category,
      edible: parseFloat(item.edible) || 100,
      energyKCal: parseFloat(item.energyKCal) || 0,
      protein: parseFloat(item.protein) || 0,
      fat: parseFloat(item.fat) || 0,
      CHO: parseFloat(item.CHO) || 0,
      dietaryFiber: parseFloat(item.dietaryFiber) || 0,
      // 可选扩展字段
      water: parseFloat(item.water) || 0,
      cholesterol: parseFloat(item.cholesterol) || 0,
      Ca: parseFloat(item.Ca) || 0,
      Fe: parseFloat(item.Fe) || 0,
      Zn: parseFloat(item.Zn) || 0,
      Na: parseFloat(item.Na) || 0,
      remark: item.remark || ''
    };
  });

  // 合并到现有数据库 (去重)
  const existing = loadFoodDatabase();
  const existingCodes = new Set(existing.map(f => f.foodCode));
  const newItems = processed.filter(f => !existingCodes.has(f.foodCode));
  
  const merged = [...existing, ...newItems];
  wx.setStorageSync('foodDatabase', merged);

  if (onProgress) onProgress(rawData.length, rawData.length);
  return newItems.length;
}

/**
 * 根据食物编码推断分类
 */
function getCategoryFromCode(code) {
  if (!code) return null;
  const prefix = String(code).substring(0, 2);
  const categoryMap = {
    '01': '谷类',
    '02': '薯类',
    '03': '干豆',
    '04': '蔬菜',
    '05': '菌藻',
    '06': '水果',
    '07': '坚果',
    '08': '畜肉',
    '09': '禽肉',
    '10': '乳类',
    '11': '蛋类',
    '12': '鱼虾蟹',
    '13': '婴幼儿',
    '14': '小吃',
    '15': '速食',
    '16': '饮料',
    '17': '含酒精',
    '18': '糖蜜饯',
    '19': '油脂',
    '20': '调味',
    '21': '其他'
  };
  return categoryMap[prefix] || null;
}

/**
 * 获取所有分类列表
 */
function getCategories(database) {
  const db = database || loadFoodDatabase();
  const categories = new Set();
  db.forEach(f => {
    if (f.category) categories.add(f.category);
  });
  return Array.from(categories).sort();
}

/**
 * 根据分类获取食物列表
 */
function getFoodsByCategory(database, category, limit = 50) {
  const db = database || loadFoodDatabase();
  return db.filter(f => f.category === category).slice(0, limit);
}

module.exports = {
  searchFoods,
  loadFoodDatabase,
  importFoodData,
  getCategoryFromCode,
  getCategories,
  getFoodsByCategory
};
