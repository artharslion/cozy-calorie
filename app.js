// Cozy卡路里 - 治愈系饮食记录小程序
var foodSearch = require('./utils/food-search.js');

App({
  globalData: {
    userProfile: null,
    calorieGoals: null,
    todayRecords: null,
    foodDatabase: null,
    favorites: []
  },

  onLaunch: function() {
    // 1. 恢复本地数据
    this.loadFromStorage();

    // 2. 初始化食物数据库
    this.initFoodDatabase();

    // 3. 初始化云开发（AI 识别需要）
    this.initCloud();

    // 4. 判断是否需要进入设置页
    try {
      var userProfile = wx.getStorageSync('userProfile');
      if (!userProfile) {
        wx.reLaunch({ url: '/pages/setup/setup' });
      }
    } catch (e) {
      wx.reLaunch({ url: '/pages/setup/setup' });
    }
  },

  initCloud: function() {
    if (!wx.cloud) {
      console.warn('云开发 SDK 未加载，AI 识别功能不可用');
      return;
    }
    try {
      wx.cloud.init({
        env: 'cloud1-d7gdmkha716d22097',
        traceUser: true
      });
      console.log('云开发初始化成功');
    } catch (e) {
      console.warn('云开发初始化失败:', e.message || e);
    }
  },

  initFoodDatabase: function() {
    var db = foodSearch.loadFoodDatabase();
    this.globalData.foodDatabase = db;
    if (db.length > 0) {
      console.log('食物数据库已加载: ' + db.length + ' 种食物');
    }
  },

  loadFromStorage: function() {
    try {
      this.globalData.userProfile = wx.getStorageSync('userProfile') || null;
      this.globalData.calorieGoals = wx.getStorageSync('calorieGoals') || null;
      this.globalData.favorites = wx.getStorageSync('favorites') || [];
      this.globalData.foodDatabase = wx.getStorageSync('foodDatabase') || [];
    } catch (e) {
      console.error('数据加载失败:', e);
    }
  },

  saveUserProfile: function(profile, goals) {
    this.globalData.userProfile = profile;
    this.globalData.calorieGoals = goals;
    wx.setStorageSync('userProfile', profile);
    wx.setStorageSync('calorieGoals', goals);
  },

  updateUserProfile: function(updates) {
    var profile = this.globalData.userProfile || {};
    for (var key in updates) { profile[key] = updates[key]; }
    this.globalData.userProfile = profile;
    wx.setStorageSync('userProfile', profile);
  },

  getToday: function() {
    var now = new Date();
    var y = now.getFullYear();
    var m = String(now.getMonth() + 1).padStart(2, '0');
    var d = String(now.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  },

  loadDayRecord: function(date) {
    var key = 'record_' + date;
    return wx.getStorageSync(key) || { date: date, foods: [], water: 0, weight: null };
  },

  saveDayRecord: function(date, record) {
    var key = 'record_' + date;
    wx.setStorageSync(key, record);
    if (date === this.getToday()) {
      this.globalData.todayRecords = record;
    }
  },

  toggleFavorite: function(food) {
    var idx = -1;
    for (var i = 0; i < this.globalData.favorites.length; i++) {
      if (this.globalData.favorites[i].foodCode === food.foodCode) { idx = i; break; }
    }
    if (idx > -1) {
      this.globalData.favorites.splice(idx, 1);
    } else {
      this.globalData.favorites.unshift(food);
    }
    wx.setStorageSync('favorites', this.globalData.favorites);
    return idx === -1;
  },

  isFavorite: function(foodCode) {
    for (var i = 0; i < this.globalData.favorites.length; i++) {
      if (this.globalData.favorites[i].foodCode === foodCode) return true;
    }
    return false;
  }
});
