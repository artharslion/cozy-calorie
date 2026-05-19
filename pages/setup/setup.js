// Cozy卡路里 - 设置/欢迎页 (4步版：性别→身体→目标强度→活动确认)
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
    totalSteps: 4,

    // Step 1: 性别
    gender: '',

    // Step 2: 身体数据
    age: '',
    height: '',
    currentWeight: '',
    currentWeightDecimal: 0,

    // Step 3: 目标 & 强度
    targetWeight: '',
    targetWeightDecimal: 0,
    dietIntensity: '',
    recommendedWeeks: 12,
    weightToLose: 0,
    weeklyLossRate: '0',
    estimatedTime: '',

    // Step 4: 活动 & 确认
    activityLevel: '',
    targetWeeks: '',

    // 预览 & 警告
    preview: null,      // { bmr, tdee, dailyDeficit, effectiveDeficit, dailyTarget }
    safetyWarning: null, // { type, message }

    errorMsg: ''
  },

  onLoad: function() {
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
        dietIntensity: saved.dietIntensity || '',
        targetWeeks: saved.targetWeeks || '',
        activityLevel: saved.activityLevel || '',
        recommendedWeeks: saved.recommendedWeeks || 12,
        weeklyLossRate: saved.weeklyLossRate || '0',
        estimatedTime: saved.estimatedTime || '',
        currentStep: saved.currentStep || 0
      });
      this._recalcWeeks();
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
      dietIntensity: this.data.dietIntensity,
      targetWeeks: this.data.targetWeeks,
      activityLevel: this.data.activityLevel,
      recommendedWeeks: this.data.recommendedWeeks,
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
    if (field === 'currentWeight' || field === 'targetWeight') {
      this._recalcWeeks();
    }
    if (field === 'targetWeeks' && this.data.currentStep === 3) {
      this._computePreview();
    }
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
    if (field === 'currentWeight' || field === 'targetWeight') {
      this._recalcWeeks();
    }
    if (field === 'targetWeeks' && this.data.currentStep === 3) {
      this._computePreview();
    }
  },

  setDecimal: function(e) {
    var field = e.currentTarget.dataset.field;
    var val = parseFloat(e.currentTarget.dataset.value);
    var decimalKey = field + 'Decimal';
    var update = {};
    update[decimalKey] = val;
    this.setData(update);
    this._saveDraft();
    this._recalcWeeks();
  },

  // === 性别 ===
  selectGender: function(e) {
    this.setData({ gender: e.currentTarget.dataset.gender });
    this._saveDraft();
  },

  // === 减肥强度 ===
  selectIntensity: function(e) {
    var intensity = e.currentTarget.dataset.intensity;
    this.setData({ dietIntensity: intensity });
    this._recalcWeeks();
    this._saveDraft();
  },

  // 根据减肥强度自动计算推荐周数
  _recalcWeeks: function() {
    var cw = (parseFloat(this.data.currentWeight) || 0) + this.data.currentWeightDecimal;
    var tw = (parseFloat(this.data.targetWeight) || 0) + this.data.targetWeightDecimal;
    var intensity = this.data.dietIntensity;
    var weightToLose = Math.max(cw - tw, 0);
    weightToLose = Math.round(weightToLose * 10) / 10;

    var weeks = 12; // 默认
    if (intensity && weightToLose > 0) {
      weeks = calorie.recommendWeeks(cw, tw, intensity);
    }

    var weeklyLossRate = weeks > 0 ? (weightToLose / weeks).toFixed(2) : '0';
    var estimatedTime = '';
    if (weeks >= 4) {
      var months = (weeks / 4.33).toFixed(1);
      estimatedTime = '预计 ' + months + ' 个月达到目标';
    } else {
      estimatedTime = '预计 ' + weeks + ' 周达到目标';
    }

    this.setData({
      weightToLose: weightToLose,
      recommendedWeeks: weeks,
      targetWeeks: weeks,
      weeklyLossRate: weeklyLossRate,
      estimatedTime: estimatedTime
    });
    this._computePreview();
  },

  // === 活动强度 ===
  selectActivity: function(e) {
    this.setData({ activityLevel: e.currentTarget.dataset.level });
    this._saveDraft();
    this._computePreview();
  },

  // === 预计算并检查安全警告 ===
  _computePreview: function() {
    var cw = (parseFloat(this.data.currentWeight) || 65) + this.data.currentWeightDecimal;
    var tw = (parseFloat(this.data.targetWeight) || 55) + this.data.targetWeightDecimal;
    var weeks = parseInt(this.data.targetWeeks) || 12;
    var gender = this.data.gender || 'female';
    var activityLevel = this.data.activityLevel || 'light';
    var age = parseInt(this.data.age) || 25;
    var height = parseInt(this.data.height) || 165;

    if (tw >= cw) {
      this.setData({ preview: null, safetyWarning: null });
      return;
    }

    var profile = {
      gender: gender,
      age: age,
      height: height,
      currentWeight: cw,
      targetWeight: tw,
      activityLevel: activityLevel,
      targetWeeks: weeks
    };

    var goals = calorie.calculateAll(profile);
    var warning = calorie.checkSafetyWarning(
      goals.tdee,
      goals.dailyDeficit,
      goals.dailyTarget,
      gender,
      weeks,
      goals.weightLoss
    );

    this.setData({
      preview: {
        bmr: goals.bmr,
        tdee: goals.tdee,
        dailyDeficit: goals.dailyDeficit,
        effectiveDeficit: goals.effectiveDeficit,
        dailyTarget: goals.dailyTarget
      },
      safetyWarning: warning
    });
  },

  // === 步骤切换 ===
  nextStep: function() {
    var step = this.data.currentStep;

    // Step 0 → 1: 需要性别
    if (step === 0 && !this.data.gender) {
      this.showError('请选择你的性别哦 💛');
      return;
    }

    // Step 1 → 2: 进入时初始化默认值
    if (step === 1) {
      var update = {};
      if (!this.data.age) update.age = 25;
      if (!this.data.height) update.height = 165;
      if (!this.data.currentWeight) update.currentWeight = 65;
      if (Object.keys(update).length) this.setData(update);
    }

    // Step 2 → 3: 进入时初始化默认值 + 预计算
    if (step === 2) {
      var u2 = {};
      if (!this.data.targetWeight) u2.targetWeight = 55;
      if (Object.keys(u2).length) this.setData(u2);
      this._recalcWeeks();
      // 如果没有选强度，自动选 normal
      if (!this.data.dietIntensity) {
        this.setData({ dietIntensity: 'normal' });
        this._recalcWeeks();
      }
    }

    // Step 3 → 提交前验证
    if (step === 3) {
      this.onSubmit();
      return;
    }

    this.setData({ currentStep: step + 1 });
    this._saveDraft();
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

    // 如果仍有安全警告，弹窗确认
    var warning = this.data.safetyWarning;
    if (warning) {
      var that = this;
      wx.showModal({
        title: '计划确认',
        content: warning.message + '\n\n确定要继续吗？',
        confirmText: '继续',
        cancelText: '修改计划',
        success: function(res) {
          if (res.confirm) {
            that._doSubmit(cw, tw, weeks);
          }
        }
      });
      return;
    }

    this._doSubmit(cw, tw, weeks);
  },

  _doSubmit: function(cw, tw, weeks) {
    var data = this.data;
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

    // 将 effectiveDeficit 存到 goals（兼容 dashboard 新逻辑）
    goals.effectiveDeficit = goals.effectiveDeficit;
    wx.setStorageSync('calorieGoals', goals);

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
