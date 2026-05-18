// OtterLife 治愈系 Dashboard - 今日看板
const storage = require('../../utils/storage.js');
const app = getApp();

Page({
  data: {
    // 日期与问候
    dateStr: '',
    greeting: '',

    // 热量数据
    consumedCalories: 0,
    dailyTarget: 1500,
    remainingCalories: 1500,
    progressDeg: 0,

    // 饮水数据
    waterCurrent: 0,
    waterTarget: 2000,
    waterCupsFilled: 0,

    // 体重数据
    todayWeight: null,
    weightLost: 0,
    showWeightInput: false,
    weightInput: '',

    // 餐次小结
    mealSummary: {
      breakfast: 0,
      lunch: 0,
      dinner: 0,
      snack: 0
    }
  },

  // ==================== 生命周期 ====================

  onLoad() {
    // 检查用户资料
    var profile = app.globalData.userProfile || wx.getStorageSync('userProfile');
    if (!profile) {
      wx.reLaunch({ url: '/pages/setup/setup' });
      return;
    }
    // 确保 globalData 有最新值
    if (!app.globalData.userProfile) {
      app.globalData.userProfile = profile;
    }
    if (!app.globalData.calorieGoals) {
      var goals = wx.getStorageSync('calorieGoals');
      if (goals) app.globalData.calorieGoals = goals;
    }
  },

  onShow() {
    // 每次显示时刷新数据（从其他页面返回时也能更新）
    this.refreshData();
  },

  // ==================== 数据刷新 ====================

  refreshData() {
    const today = storage.getToday();
    const record = storage.getTodayRecord();
    const goals = app.globalData.calorieGoals || storage.getCalorieGoals();

    // 日期与问候
    const dateStr = this.formatDate(today);
    const greeting = this.getGreeting();

    // 热量计算
    const dailyTarget = goals ? goals.dailyTarget : 1500;
    const mealSummary = storage.getMealCaloriesSummary(today);
    const consumedCalories = mealSummary.breakfast + mealSummary.lunch + mealSummary.dinner + mealSummary.snack;
    const remainingCalories = dailyTarget - consumedCalories;
    const progressPercent = Math.min((consumedCalories / dailyTarget) * 100, 100);
    const progressDeg = Math.round(progressPercent * 3.6); // 100% = 360deg

    // 饮水
    const waterCurrent = record.water || 0;
    const waterCupsFilled = Math.floor(waterCurrent / 250);

    // 体重
    const todayWeight = record.weight || null;

    // 计算减重：当前体重 vs 历史最低体重
    const weightLost = this.calculateWeightLost(todayWeight);

    this.setData({
      dateStr,
      greeting,
      consumedCalories,
      dailyTarget,
      remainingCalories,
      progressDeg,
      waterCurrent,
      waterCupsFilled,
      todayWeight,
      weightLost,
      mealSummary
    });
  },

  /**
   * 计算已减重：当前体重 - 历史最低体重
   * 如果没有历史数据或当前未记录体重，返回 0
   */
  calculateWeightLost(currentWeight) {
    if (!currentWeight) return 0;

    const dates = storage.getAllRecordDates(90);
    let lowestWeight = Infinity;
    let hasHistory = false;

    for (let i = 0; i < dates.length; i++) {
      const record = storage.getDayRecord(dates[i]);
      if (record.weight && record.weight > 0) {
        hasHistory = true;
        if (record.weight < lowestWeight) {
          lowestWeight = record.weight;
        }
      }
    }

    if (!hasHistory) return 0;

    // 如果当前体重就是最低的，说明没有减重
    const lost = currentWeight - lowestWeight;
    // 只返回正值（减重），增重返回 0
    return lost > 0 ? Math.round(lost * 10) / 10 : 0;
  },

  // ==================== 日期与问候 ====================

  formatDate(dateStr) {
    const parts = dateStr.split('-');
    const month = parseInt(parts[1], 10);
    const day = parseInt(parts[2], 10);
    const weekDays = ['日', '一', '二', '三', '四', '五', '六'];
    const d = new Date(dateStr);
    const weekDay = weekDays[d.getDay()];
    return `${month}月${day}日 周${weekDay}`;
  },

  getGreeting() {
    const hour = new Date().getHours();
    if (hour < 6) return '🌙 夜深了，记得早点休息哦';
    if (hour < 9) return '🌅 早安！新的一天从好好吃早餐开始';
    if (hour < 12) return '☀️ 上午好！今天也是元气满满的一天';
    if (hour < 14) return '🍱 中午啦，记得好好吃午饭哦';
    if (hour < 18) return '🌤️ 下午好，别忘了补充水分';
    if (hour < 21) return '🌆 晚上好，晚餐记得适量哦';
    return '🌙 夜深了，早点休息吧';
  },

  // ==================== 饮水交互 ====================

  onWaterCupTap(e) {
    const index = e.currentTarget.dataset.index;
    const currentFilled = this.data.waterCupsFilled;

    // 如果点击已填满的杯子之后的位置，不操作
    if (index > currentFilled) return;

    // 点击已填满的杯子：取消该杯及之后的（减少饮水量）
    const newCups = index + 1;
    if (newCups <= currentFilled) {
      const newWater = newCups * 250;
      const today = storage.getToday();
      const record = storage.getTodayRecord();
      record.water = newWater;
      storage.saveTodayRecord(record);
      this.setData({
        waterCurrent: newWater,
        waterCupsFilled: newCups
      });
    }
  },

  onAddWater() {
    const today = storage.getToday();
    const newWater = storage.addWater(today, 250);
    const waterCupsFilled = Math.min(Math.floor(newWater / 250), 8);

    this.setData({
      waterCurrent: newWater,
      waterCupsFilled
    });

    // 达标提示
    if (newWater >= this.data.waterTarget && newWater - 250 < this.data.waterTarget) {
      wx.showToast({
        title: '🎉 饮水目标达成！',
        icon: 'none',
        duration: 2000
      });
    }
  },

  // ==================== 体重交互 ====================

  onShowWeightInput() {
    this.setData({
      showWeightInput: true,
      weightInput: this.data.todayWeight ? String(this.data.todayWeight) : ''
    });
  },

  onHideWeightInput() {
    this.setData({ showWeightInput: false });
  },

  onWeightInput(e) {
    this.setData({ weightInput: e.detail.value });
  },

  onSaveWeight() {
    const weight = parseFloat(this.data.weightInput);
    if (!weight || weight <= 0 || weight > 500) {
      wx.showToast({ title: '请输入有效体重', icon: 'none' });
      return;
    }

    const today = storage.getToday();
    storage.setWeight(today, weight);

    // 重新计算减重
    const weightLost = this.calculateWeightLost(weight);

    this.setData({
      todayWeight: weight,
      weightLost: weightLost,
      showWeightInput: false,
      weightInput: ''
    });

    wx.showToast({ title: '体重已记录 ✨', icon: 'none' });
  },

  // ==================== 餐次导航 ====================

  onMealTap(e) {
    const meal = e.currentTarget.dataset.meal;
    // 跳转到饮食页，可携带餐次参数
    wx.switchTab({
      url: '/pages/diet/diet'
    });
  },

  // ==================== FAB 悬浮按钮 ====================

  onFabTap() {
    wx.switchTab({
      url: '/pages/diet/diet'
    });
  }
});