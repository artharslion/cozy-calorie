// Cozy卡路里 - 设置/欢迎页 (可爱步进器版)
var calorie = require('../../utils/calorie.js');
var app = getApp();

// 各字段的步进值和范围
var STEP_CONFIG = {
  age:            { step: 1,  min: 10, max: 100, defaultVal: 25 },
  height:         { step: 1,  min: 100, max: 250, defaultVal: 165 },
  currentWeight:  { step: 1,  min: 30,  max: 300, defaultVal: 65 },
  targetWeight:   { step: 1,  min: 30,  max: 200, defaultVal: 55 },
  targetWeeks:    { step: 1,  min: 1,   max: 52,  defaultVal: 12 }
};

Page({
  data: {
    currentStep: 0,
    gender: '',
    age: '',
    height: '',
    currentWeight: '',
    currentWeightDecimal: 0,
    targetWeight: '',
    targetWeightDecimal: 0,
    activityLevel: '',
    targetWeeks: '',
    errorMsg: ''
  },

  onLoad: function() {
    // 尝试恢复已输入的数据
    var saved = wx.getStorageSync('setupDraft');
    if (saved) {
      this.setData({
        gender: saved.gender || '',
        age: saved.age || '',
        height: saved.height || '',
        currentWeight: saved.currentWeight || '',
        currentWeightDecimal: saved.currentWeightDecimal || 0,
        targetWeight: saved.targetWeight || '',
        targetWeightDecimal: saved.targetWeightDecimal || 0,
        activityLevel: saved.activityLevel || '',
        targetWeeks: saved.targetWeeks || '',
        currentStep: saved.currentStep || 0
      });
    }
  },

  // === 保存草稿 ===
  _saveDraft: function() {
    wx.setStorageSync('setupDraft', {
      gender: this.data.gender,
      age: this.data.age,
      height: this.data.height,
      currentWeight: this.data.currentWeight,
      currentWeightDecimal: this.data.currentWeightDecimal,
      targetWeight: this.data.targetWeight,
      targetWeightDecimal: this.data.targetWeightDecimal,
      activityLevel: this.data.activityLevel,
      targetWeeks: this.data.targetWeeks,
      currentStep: this.data.currentStep
    });
  },

  // === 步进器 ===
  stepUp: function(e) {
    var field = e.currentTarget.dataset.field;
    var config = STEP_CONFIG[field];
    var val = parseInt(this.data[field]) || config.defaultVal;
    val = Math.min(val + config.step, config.max);
    var update = {};
    update[field] = val;
    this.setData(update);
    this._saveDraft();
  },

  stepDown: function(e) {
    var field = e.currentTarget.dataset.field;
    var config = STEP_CONFIG[field];
    var val = parseInt(this.data[field]) || config.defaultVal;
    val = Math.max(val - config.step, config.min);
    var update = {};
    update[field] = val;
    this.setData(update);
    this._saveDraft();
  },

  setDecimal: function(e) {
    var field = e.currentTarget.dataset.field;
    var val = parseFloat(e.currentTarget.dataset.value);
    var decimalKey = field + 'Decimal';
    var update = {};
    update[decimalKey] = val;
    this.setData(update);
    this._saveDraft();
  },

  // === 性别 ===
  selectGender: function(e) {
    var gender = e.currentTarget.dataset.gender;
    this.setData({ gender: gender });
    this._saveDraft();
  },

  // === 活动强度 ===
  selectActivity: function(e) {
    var level = e.currentTarget.dataset.level;
    this.setData({ activityLevel: level });
    this._saveDraft();
  },

  // === 步骤切换 ===
  nextStep: function() {
    var step = this.data.currentStep;
    if (step === 0 && !this.data.gender) {
      this.showError('请选择你的性别哦 💛');
      return;
    }
    if (step < 2) {
      var update = { currentStep: step + 1 };
      // 进入第2步时，初始化默认值
      if (step === 0) {
        if (!this.data.age) update.age = 25;
        if (!this.data.height) update.height = 165;
        if (!this.data.currentWeight) update.currentWeight = 65;
      }
      // 进入第3步时，初始化默认值
      if (step === 1) {
        if (!this.data.targetWeight) update.targetWeight = 55;
        if (!this.data.targetWeeks) update.targetWeeks = 12;
      }
      this.setData(update);
      this._saveDraft();
    }
  },

  prevStep: function() {
    if (this.data.currentStep > 0) {
      this.setData({ currentStep: this.data.currentStep - 1 });
      this._saveDraft();
    }
  },

  // === 提交 ===
  onSubmit: function() {
    var data = this.data;
    var cw = (parseFloat(data.currentWeight) || 0) + data.currentWeightDecimal;
    var tw = (parseFloat(data.targetWeight) || 0) + data.targetWeightDecimal;
    var weeks = parseInt(data.targetWeeks) || 0;

    if (!data.activityLevel) { this.showError('请选择活动强度'); return; }
    if (cw < 30 || cw > 300) { this.showError('当前体重范围 30-300kg'); return; }
    if (tw < 30 || tw > 200) { this.showError('目标体重范围 30-200kg'); return; }
    if (weeks < 1 || weeks > 52) { this.showError('计划周数 1-52 周'); return; }
    if (tw >= cw) { this.showError('目标体重需小于当前体重 🌱'); return; }

    var profile = {
      gender: data.gender,
      age: parseInt(data.age) || 25,
      height: parseInt(data.height) || 165,
      currentWeight: cw,
      targetWeight: tw,
      activityLevel: data.activityLevel,
      targetWeeks: weeks
    };

    var goals = calorie.calculateAll(profile);
    app.saveUserProfile(profile, goals);

    // 清除草稿
    wx.removeStorageSync('setupDraft');

    wx.reLaunch({ url: '/pages/dashboard/dashboard' });
  },

  // === 错误提示 ===
  showError: function(msg) {
    this.setData({ errorMsg: msg });
    setTimeout(function() {
      this.setData({ errorMsg: '' });
    }.bind(this), 2500);
  },

  hideError: function() {
    this.setData({ errorMsg: '' });
  }
});
