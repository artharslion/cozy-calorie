/**
 * 本地存储工具模块
 * 封装 wx.Storage API，提供类型安全的读写操作
 */

/**
 * 获取今日日期键 (YYYY-MM-DD)
 */
function getToday() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * 获取指定日期的记录键
 */
function getRecordKey(date) {
  return `record_${date}`;
}

// ==================== 用户资料 ====================

function getUserProfile() {
  return wx.getStorageSync('userProfile') || null;
}

function saveUserProfile(profile) {
  wx.setStorageSync('userProfile', profile);
}

// ==================== 热量目标 ====================

function getCalorieGoals() {
  return wx.getStorageSync('calorieGoals') || null;
}

function saveCalorieGoals(goals) {
  wx.setStorageSync('calorieGoals', goals);
}

// ==================== 每日记录 ====================

/**
 * 获取指定日期的完整记录
 */
function getDayRecord(date) {
  const key = getRecordKey(date);
  return wx.getStorageSync(key) || {
    date: date,
    foods: [],
    water: 0,
    weight: null
  };
}

/**
 * 保存指定日期的完整记录
 */
function saveDayRecord(date, record) {
  const key = getRecordKey(date);
  wx.setStorageSync(key, record);
}

/**
 * 获取今日记录
 */
function getTodayRecord() {
  return getDayRecord(getToday());
}

/**
 * 保存今日记录
 */
function saveTodayRecord(record) {
  saveDayRecord(getToday(), record);
}

// ==================== 饮食记录操作 ====================

/**
 * 向指定日期的指定餐次添加食物
 * @param {string} date - 日期 YYYY-MM-DD
 * @param {string} mealType - 餐次: 'breakfast' | 'lunch' | 'dinner' | 'snack'
 * @param {Object} foodItem - { foodName, foodCode, weight, energy, protein, fat, carbs, mealType, time }
 */
function addFoodToDate(date, mealType, foodItem) {
  const record = getDayRecord(date);
  foodItem.mealType = mealType;
  foodItem.id = `${date}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  foodItem.time = foodItem.time || new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  record.foods.push(foodItem);
  saveDayRecord(date, record);
  return record;
}

/**
 * 删除指定日期的某条饮食记录
 */
function removeFoodFromDate(date, foodId) {
  const record = getDayRecord(date);
  record.foods = record.foods.filter(f => f.id !== foodId);
  saveDayRecord(date, record);
  return record;
}

/**
 * 获取某日某餐次的所有食物
 */
function getMealFoods(date, mealType) {
  const record = getDayRecord(date);
  return record.foods.filter(f => f.mealType === mealType);
}

/**
 * 计算某日已摄入总热量
 */
function getDayTotalCalories(date) {
  const record = getDayRecord(date);
  return record.foods.reduce((sum, f) => sum + (f.energy || 0), 0);
}

/**
 * 计算某日各餐次热量汇总
 */
function getMealCaloriesSummary(date) {
  const record = getDayRecord(date);
  const summary = {
    breakfast: 0,
    lunch: 0,
    dinner: 0,
    snack: 0
  };
  record.foods.forEach(f => {
    if (summary[f.mealType] !== undefined) {
      summary[f.mealType] += (f.energy || 0);
    }
  });
  return summary;
}

// ==================== 饮水记录 ====================

function addWater(date, amount) {
  const record = getDayRecord(date);
  record.water = (record.water || 0) + amount;
  saveDayRecord(date, record);
  return record.water;
}

function getWater(date) {
  var record = getDayRecord(date);
  return record.water || 0;
}

// ==================== 体重记录 ====================

function setWeight(date, weight) {
  var record = getDayRecord(date);
  record.weight = weight;
  saveDayRecord(date, record);
  return record;
}

function getWeight(date) {
  var record = getDayRecord(date);
  return record.weight;
}

// ==================== 运动记录 ====================

function addExercise(date, exercise) {
  var record = getDayRecord(date);
  if (!record.exercises) record.exercises = [];
  exercise.id = 'ex_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
  exercise.time = exercise.time || new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  record.exercises.push(exercise);
  saveDayRecord(date, record);
  return record;
}

function removeExercise(date, exerciseId) {
  var record = getDayRecord(date);
  if (!record.exercises) return record;
  record.exercises = record.exercises.filter(function(e) { return e.id !== exerciseId; });
  saveDayRecord(date, record);
  return record;
}

function getExerciseCalories(date) {
  var record = getDayRecord(date);
  if (!record.exercises) return 0;
  return record.exercises.reduce(function(s, e) { return s + (e.calories || 0); }, 0);
}

function getExercises(date) {
  var record = getDayRecord(date);
  return record.exercises || [];
}

// ==================== 历史记录 ====================

/**
 * 获取所有有记录的日期列表
 * @param {number} limit - 最大返回数量
 */
function getAllRecordDates(limit = 90) {
  const info = wx.getStorageInfoSync();
  const keys = info.keys.filter(k => k.startsWith('record_'));
  const dates = keys
    .map(k => k.replace('record_', ''))
    .filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort()
    .reverse()
    .slice(0, limit);
  return dates;
}

/**
 * 获取历史记录摘要列表
 */
function getHistorySummary(limit = 30) {
  const dates = getAllRecordDates(limit);
  return dates.map(date => {
    const record = getDayRecord(date);
    const totalCal = record.foods.reduce((s, f) => s + (f.energy || 0), 0);
    return {
      date,
      weight: record.weight,
      calories: totalCal,
      water: record.water || 0,
      foodCount: record.foods.length
    };
  });
}

/**
 * 复制某天的饮食记录到另一天
 */
function copyDayRecord(fromDate, toDate) {
  const sourceRecord = getDayRecord(fromDate);
  const targetRecord = getDayRecord(toDate);
  
  const newFoods = sourceRecord.foods.map(f => ({
    ...f,
    id: `${toDate}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    time: f.time // 保持原用餐时间
  }));
  
  targetRecord.foods = [...targetRecord.foods, ...newFoods];
  saveDayRecord(toDate, targetRecord);
  return targetRecord;
}

// ==================== 食物数据库与收藏 ====================

function getFoodDatabase() {
  var db = wx.getStorageSync('foodDatabase');
  if (db && db.length > 0) return db;
  
  // fallback: 尝试从预置数据加载
  var foodSearch = require('./food-search.js');
  return foodSearch.loadFoodDatabase();
}

function saveFoodDatabase(data) {
  wx.setStorageSync('foodDatabase', data);
}

function getFavorites() {
  return wx.getStorageSync('favorites') || [];
}

function saveFavorites(favorites) {
  wx.setStorageSync('favorites', favorites);
}

function toggleFavorite(food) {
  const favorites = getFavorites();
  const idx = favorites.findIndex(f => f.foodCode === food.foodCode);
  if (idx > -1) {
    favorites.splice(idx, 1);
  } else {
    favorites.unshift(food);
  }
  saveFavorites(favorites);
  return idx === -1;
}

function isFavorite(foodCode) {
  const favorites = getFavorites();
  return favorites.some(f => f.foodCode === foodCode);
}

// ==================== 数据导出/重置 ====================

function getAllData() {
  const dates = getAllRecordDates(365);
  const records = dates.map(d => getDayRecord(d));
  return {
    profile: getUserProfile(),
    goals: getCalorieGoals(),
    favorites: getFavorites(),
    records
  };
}

function resetAllData() {
  const info = wx.getStorageInfoSync();
  info.keys.forEach(k => wx.removeStorageSync(k));
}

module.exports = {
  getToday,
  getRecordKey,
  getUserProfile,
  saveUserProfile,
  getCalorieGoals,
  saveCalorieGoals,
  getDayRecord,
  saveDayRecord,
  getTodayRecord,
  saveTodayRecord,
  addFoodToDate,
  removeFoodFromDate,
  getMealFoods,
  getDayTotalCalories,
  getMealCaloriesSummary,
  addWater,
  getWater,
  addExercise,
  removeExercise,
  getExerciseCalories,
  getExercises,
  setWeight,
  getWeight,
  getAllRecordDates,
  getHistorySummary,
  copyDayRecord,
  getFoodDatabase,
  saveFoodDatabase,
  getFavorites,
  saveFavorites,
  toggleFavorite,
  isFavorite,
  getAllData,
  resetAllData
};
