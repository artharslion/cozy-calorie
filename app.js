// Cozy卡路里 - 治愈系饮食记录小程序
// App 入口文件

var foodSearch = require('./utils/food-search.js');

App({
  globalData: {
    userProfile: null,
    calorieGoals: null,
    todayRecords: null,
    foodDatabase: null,
    favorites: []
  },

  onLaunch() {
    this.loadFromStorage();
    
    // 初始化食物数据库（首次加载到 storage）
    this.initFoodDatabase();
    
    // 判断是否需要进入设置页
    try {
      var userProfile = wx.getStorageSync('userProfile');
      if (!userProfile) {
        wx.reLaunch({ url: '/pages/setup/setup' });
      }
    } catch (e) {
      wx.reLaunch({ url: '/pages/setup/setup' });
    }
  },

  initFoodDatabase: function() {
    var db = foodSearch.loadFoodDatabase();
    this.globalData.foodDatabase = db;
    if (db.length > 0) {
      console.log('食物数据库已加载: ' + db.length + ' 种食物');
    }
  },

  loadFromStorage() {
    try {
      this.globalData.userProfile = wx.getStorageSync('userProfile') || null;
      this.globalData.calorieGoals = wx.getStorageSync('calorieGoals') || null;
      this.globalData.favorites = wx.getStorageSync('favorites') || [];
      this.globalData.foodDatabase = wx.getStorageSync('foodDatabase') || [];
    } catch (e) {
      console.error('数据加载失败:', e);
    }
  },

  // 保存用户资料和计算目标
  saveUserProfile(profile, goals) {
    this.globalData.userProfile = profile;
    this.globalData.calorieGoals = goals;
    wx.setStorageSync('userProfile', profile);
    wx.setStorageSync('calorieGoals', goals);
  },

  // 更新用户资料（如体重变化）
  updateUserProfile(updates) {
    const profile = { ...this.globalData.userProfile, ...updates };
    this.globalData.userProfile = profile;
    wx.setStorageSync('userProfile', profile);
  },

  // 获取今日日期字符串
  getToday() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  },

  // 加载指定日期的记录
  loadDayRecord(date) {
    const key = `record_${date}`;
    return wx.getStorageSync(key) || { date, foods: [], water: 0, weight: null };
  },

  // 保存指定日期的记录
  saveDayRecord(date, record) {
    const key = `record_${date}`;
    wx.setStorageSync(key, record);
    
    // 同步更新今日记录
    if (date === this.getToday()) {
      this.globalData.todayRecords = record;
    }
  },

  // 添加/移除收藏食物
  toggleFavorite(food) {
    const idx = this.globalData.favorites.findIndex(f => f.foodCode === food.foodCode);
    if (idx > -1) {
      this.globalData.favorites.splice(idx, 1);
    } else {
      this.globalData.favorites.unshift(food);
    }
    wx.setStorageSync('favorites', this.globalData.favorites);
    return idx === -1; // true = added, false = removed
  },

  isFavorite(foodCode) {
    return this.globalData.favorites.some(f => f.foodCode === foodCode);
  }
});
