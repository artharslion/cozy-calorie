/**
 * 热量计算工具模块
 * 使用 Mifflin-St Jeor 公式计算 BMR、TDEE、每日热量缺口及目标摄入
 */

// 活动强度系数
const ACTIVITY_MULTIPLIERS = {
  light: 1.375,    // 轻度活动 (每周运动 1-3 天)
  moderate: 1.55,  // 中度活动 (每周运动 3-5 天)
  heavy: 1.725     // 重度活动 (每周运动 6-7 天)
};

// 安全最低摄入热量 (kcal/天)
const MIN_CALORIES = {
  male: 1500,
  female: 1200
};

/**
 * 计算基础代谢率 (BMR)
 * 使用 Mifflin-St Jeor 公式
 * 
 * 男性: BMR = 10 × 体重(kg) + 6.25 × 身高(cm) - 5 × 年龄 - 161 + 166 
 *       = 10 × W + 6.25 × H - 5 × A + 5
 * 女性: BMR = 10 × 体重(kg) + 6.25 × 身高(cm) - 5 × 年龄 - 161
 * 
 * @param {string}  gender - 'male' | 'female'
 * @param {number}  weightKg - 当前体重 (kg)
 * @param {number}  heightCm - 身高 (cm)
 * @param {number}  age - 年龄
 * @returns {number} BMR (kcal/day)
 */
function calculateBMR(gender, weightKg, heightCm, age) {
  let bmr = 10 * weightKg + 6.25 * heightCm - 5 * age;
  bmr += (gender === 'male') ? 5 : -161;
  return Math.round(bmr);
}

/**
 * 计算总日消耗热量 (TDEE)
 * TDEE = BMR × 活动强度系数
 * 
 * @param {number} bmr - 基础代谢率
 * @param {string}  activityLevel - 'light' | 'moderate' | 'heavy'
 * @returns {number} TDEE (kcal/day)
 */
function calculateTDEE(bmr, activityLevel) {
  const multiplier = ACTIVITY_MULTIPLIERS[activityLevel] || ACTIVITY_MULTIPLIERS.light;
  return Math.round(bmr * multiplier);
}

/**
 * 计算每日热量缺口
 * 1kg 体脂 ≈ 7700 kcal
 * 总缺口 = (当前体重 - 目标体重) × 7700
 * 每日缺口 = 总缺口 / (目标周数 × 7)
 * 
 * @param {number} currentWeight - 当前体重 (kg)
 * @param {number} targetWeight - 目标体重 (kg)
 * @param {number} targetWeeks - 期望达成周数
 * @returns {number} 每日热量缺口 (kcal/day)
 */
function calculateDailyDeficit(currentWeight, targetWeight, targetWeeks) {
  const weightLoss = currentWeight - targetWeight;
  if (weightLoss <= 0) return 0; // 不需要减重
  
  const totalDeficit = weightLoss * 7700;
  const days = targetWeeks * 7;
  return Math.round(totalDeficit / days);
}

/**
 * 计算每日目标摄入热量
 * 目标摄入 = TDEE - 每日缺口
 * 不低于安全最低值
 * 
 * @param {number} tdee - 总日消耗
 * @param {number} dailyDeficit - 每日缺口
 * @param {string}  gender - 'male' | 'female'
 * @returns {number} 每日目标摄入 (kcal/day)
 */
function calculateDailyTarget(tdee, dailyDeficit, gender) {
  const target = tdee - dailyDeficit;
  const minCal = MIN_CALORIES[gender] || 1200;
  return Math.max(Math.round(target), minCal);
}

/**
 * 一键计算所有热量目标
 * 
 * @param {Object} profile - 用户资料
 * @param {string}  profile.gender - 'male' | 'female'
 * @param {number}  profile.age - 年龄
 * @param {number}  profile.height - 身高 (cm)
 * @param {number}  profile.currentWeight - 当前体重 (kg)
 * @param {number}  profile.targetWeight - 目标体重 (kg)
 * @param {string}  profile.activityLevel - 'light' | 'moderate' | 'heavy'
 * @param {number}  profile.targetWeeks - 目标周数
 * @returns {Object} { bmr, tdee, dailyDeficit, dailyTarget, totalDeficit, weightLoss }
 */
function calculateAll(profile) {
  const { gender, age, height, currentWeight, targetWeight, activityLevel, targetWeeks } = profile;

  const bmr = calculateBMR(gender, currentWeight, height, age);
  const tdee = calculateTDEE(bmr, activityLevel);
  const dailyDeficit = calculateDailyDeficit(currentWeight, targetWeight, targetWeeks);
  const dailyTarget = calculateDailyTarget(tdee, dailyDeficit, gender);
  
  const weightLoss = currentWeight - targetWeight;
  const totalDeficit = weightLoss * 7700;

  return {
    bmr,
    tdee,
    dailyDeficit,
    dailyTarget,
    totalDeficit,
    weightLoss: Math.round(weightLoss * 10) / 10
  };
}

/**
 * 计算食物总热量
 * 食物数据为每100g含量，需根据实际重量换算
 * 
 * @param {number} energyPer100g - 每100g热量 (kcal)
 * @param {number} weightGrams - 实际食用重量 (g)
 * @returns {number} 总热量 (kcal)
 */
function calculateFoodCalories(energyPer100g, weightGrams) {
  return Math.round((energyPer100g * weightGrams) / 100);
}

/**
 * 计算食物营养成分（根据实际重量换算）
 * 
 * @param {Object} foodData - 食物数据 (每100g)
 * @param {number} weightGrams - 实际食用重量 (g)
 * @returns {Object} { energy, protein, fat, carbs, fiber }
 */
function calculateFoodNutrition(foodData, weightGrams) {
  const ratio = weightGrams / 100;
  return {
    energy: Math.round((parseFloat(foodData.energyKCal) || 0) * ratio),
    protein: Math.round((parseFloat(foodData.protein) || 0) * ratio * 10) / 10,
    fat: Math.round((parseFloat(foodData.fat) || 0) * ratio * 10) / 10,
    carbs: Math.round((parseFloat(foodData.CHO) || 0) * ratio * 10) / 10,
    fiber: Math.round((parseFloat(foodData.dietaryFiber) || 0) * ratio * 10) / 10
  };
}

/**
 * 获取活动强度中文标签
 */
function getActivityLabel(level) {
  const labels = {
    light: '🪶 轻度活动',
    moderate: '🏃 中度活动',
    heavy: '💪 重度活动'
  };
  return labels[level] || '轻度活动';
}

/**
 * 获取活动强度描述
 */
function getActivityDescription(level) {
  const descs = {
    light: '每周运动 1-3 天，久坐办公为主',
    moderate: '每周运动 3-5 天，适度体力活动',
    heavy: '每周运动 6-7 天，高强度体力劳动'
  };
  return descs[level] || '';
}

module.exports = {
  calculateBMR,
  calculateTDEE,
  calculateDailyDeficit,
  calculateDailyTarget,
  calculateAll,
  calculateFoodCalories,
  calculateFoodNutrition,
  getActivityLabel,
  getActivityDescription,
  ACTIVITY_MULTIPLIERS,
  MIN_CALORIES
};
