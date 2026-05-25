// Cozy卡路里 - 饮食记录页
var storage = require('../../utils/storage.js');
var calorie = require('../../utils/calorie.js');
var aiParser = require('../../utils/ai-food-parser.js');
var foodSearch = require('../../utils/food-search.js');

// 餐次配置
var MEAL_CONFIG = {
  breakfast: { name: '早餐', icon: 'icon-jiandan', type: 'breakfast' },
  lunch:    { name: '午餐', icon: 'icon-wucan', type: 'lunch' },
  dinner:   { name: '晚餐', icon: 'icon-dinner', type: 'dinner' },
  snack:    { name: '加餐', icon: 'icon-lingshi_guazi', type: 'snack' }
}

// 食物图标映射（常见食物类别 → iconfont 图标名）
var FOOD_ICON_MAP = {
  '米饭': 'icon-icon-test4', '面条': 'icon-icon-test7', '面包': 'icon-mianbao', '馒头': 'icon-icon-test8',
  '鸡蛋': 'icon-jiandan', '牛奶': 'icon-icon-test1', '酸奶': 'icon-icon-test1', '豆浆': 'icon-icon-test1',
  '苹果': 'icon-icon-test6', '香蕉': 'icon-xiangjiao', '橙子': 'icon-icon-test6', '葡萄': 'icon-icon-test11',
  '西瓜': 'icon-icon-test6', '草莓': 'icon-icon-test11', '桃子': 'icon-icon-test6', '梨': 'icon-icon-test6',
  '鸡肉': 'icon-icon-test9', '牛肉': 'icon-icon-test9', '猪肉': 'icon-icon-test9', '鱼肉': 'icon-icon-test16',
  '虾': 'icon-icon-test3', '豆腐': 'icon-icon-test13', '蔬菜': 'icon-icon-test14', '沙拉': 'icon-icon-test15',
  '咖啡': 'icon-icon-test10', '茶': 'icon-icon-test10', '果汁': 'icon-icon-test10', '可乐': 'icon-icon-test10',
  '蛋糕': 'icon-icon-test5', '饼干': 'icon-lingshi_guazi', '巧克力': 'icon-icon-test5', '冰淇淋': 'icon-icon-test5',
  '火锅': 'icon-dinner', '饺子': 'icon-icon-test8', '包子': 'icon-icon-test8', '粥': 'icon-icon-test17',
  '汉堡': 'icon-icon-test8', '披萨': 'icon-icon-test8', '三明治': 'icon-icon-test8', '寿司': 'icon-icon-test4',
  '番茄': 'icon-icon-test6', '黄瓜': 'icon-icon-test14', '胡萝卜': 'icon-icon-test14', '玉米': 'icon-icon-test6',
  '土豆': 'icon-icon-test6', '红薯': 'icon-icon-test6', '花生': 'icon-icon-test11', '核桃': 'icon-icon-test11'
}

const MEAL_ORDER = ['breakfast', 'lunch', 'dinner', 'snack']

Page({
  data: {
    // 日期
    currentDate: '',
    todayDate: '',
    displayDate: '',
    displayWeekday: '',

    // 餐次数据
    mealSections: [],

    // 统计
    totalCalories: 0,
    dailyTarget: 1800,
    caloriePercent: 0,
    calorieDeg: 0,

    // 营养素统计
    totalProtein: 0,
    totalFat: 0,
    totalCarbs: 0,
    proteinTarget: 60,
    fatTarget: 50,
    carbsTarget: 200,
    proteinPercent: 0,
    fatPercent: 0,
    carbsPercent: 0,

    // 搜索弹窗
    showSearchPopup: false,
    searchMode: 'category',
    searchKeyword: '',
    searchResults: [],
    foodCategories: [],
    activeCategory: '',
    categoryFoods: [],
    selectedFood: null,
    selectedFoodIsFav: false,
    inputWeight: 100,
    calculatedNutrition: null,
    currentMealType: 'lunch',
    currentMealLabel: '午餐',

    // AI 识别
    aiInput: '',
    aiLoading: false,
    aiFoods: [],
    aiError: '',

    // 自定义食物输入
    showCustomInput: false,
    customFoodName: '',
    customFoodCalories: '',
    customFoodWeight: '',

    // 收藏弹窗
    showFavoritesPopup: false,
    favorites: [],

    // 删除确认
    showDeleteConfirm: false,
    deleteTargetId: '',
    deleteTargetType: '',

    // 重量输入弹窗（从收藏添加）
    showWeightPrompt: false,
    weightPromptFood: null,
    weightPromptValue: 100,

    // Toast
    toastMsg: '',
    toastShow: false,

    // AI 结果编辑
    editingAiIndex: -1,
    editingAiItem: null,
    editWeight: 100,
    editEnergy: 0,
    editProtein: 0,
    editFat: 0,
    editCarbs: 0,
    editCalcEnergy: 0,
    editCalcProtein: 0,
    editCalcFat: 0,
    editCalcCarbs: 0
  },

  // 长按计时器
  _longPressTimer: null,

  onLoad() {
    const today = storage.getToday()
    this.setData({
      currentDate: today,
      todayDate: today
    })
    this._loadDateDisplay(today)
    this._loadDayData(today)
    this._loadDailyTarget()
  },

  onShow() {
    // 每次显示页面时刷新数据（可能从其他页面修改了）
    this._loadDayData(this.data.currentDate)
    this._loadDailyTarget()
  },

  // ==================== 日期导航 ====================

  prevDate() {
    const current = new Date(this.data.currentDate)
    current.setDate(current.getDate() - 1)
    const newDate = this._formatDate(current)
    this._changeDate(newDate)
  },

  nextDate() {
    const current = new Date(this.data.currentDate)
    current.setDate(current.getDate() + 1)
    const newDate = this._formatDate(current)
    // 不允许超过今天
    if (newDate > this.data.todayDate) return
    this._changeDate(newDate)
  },

  onDatePickerChange(e) {
    const selected = e.detail.value
    if (selected > this.data.todayDate) {
      this._showToast('不能选择未来的日期')
      return
    }
    this._changeDate(selected)
  },

  _changeDate(dateStr) {
    this.setData({ currentDate: dateStr })
    this._loadDateDisplay(dateStr)
    this._loadDayData(dateStr)
  },

  _loadDateDisplay(dateStr) {
    const date = new Date(dateStr)
    const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
    const month = date.getMonth() + 1
    const day = date.getDate()
    const weekday = weekdays[date.getDay()]

    let displayDate = `${month}月${day}日`
    if (dateStr === this.data.todayDate) {
      displayDate = '今天 ' + displayDate
    }

    this.setData({
      displayDate,
      displayWeekday: weekday
    })
  },

  // ==================== 数据加载 ====================

  _loadDayData(date) {
    const record = storage.getDayRecord(date)
    const mealSummary = storage.getMealCaloriesSummary(date)
    const totalCal = storage.getDayTotalCalories(date)

    // 计算营养素总量
    let totalProtein = 0
    let totalFat = 0
    let totalCarbs = 0

    const mealSections = MEAL_ORDER.map(type => {
      const config = MEAL_CONFIG[type]
      const foods = record.foods
        .filter(f => f.mealType === type)
        .map(f => {
          totalProtein += (f.protein || 0)
          totalFat += (f.fat || 0)
          totalCarbs += (f.carbs || 0)

          return {
            ...f,
            isFavorite: storage.isFavorite(f.foodCode || ''),
            icon: this._getFoodIcon(f.foodName)
          }
        })

      return {
        ...config,
        calories: mealSummary[type] || 0,
        foods,
        expanded: true
      }
    })

    const target = this.data.dailyTarget || 1800
    const percent = target > 0 ? Math.round((totalCal / target) * 100) : 0
    const calorieDeg = target > 0 ? Math.min((totalCal / target) * 360, 360) : 0

    // 营养素百分比
    const proteinTarget = this.data.proteinTarget
    const fatTarget = this.data.fatTarget
    const carbsTarget = this.data.carbsTarget
    const proteinPercent = proteinTarget > 0 ? Math.round((totalProtein / proteinTarget) * 100) : 0
    const fatPercent = fatTarget > 0 ? Math.round((totalFat / fatTarget) * 100) : 0
    const carbsPercent = carbsTarget > 0 ? Math.round((totalCarbs / carbsTarget) * 100) : 0

    this.setData({
      mealSections,
      totalCalories: totalCal,
      caloriePercent: percent,
      calorieDeg,
      totalProtein: Math.round(totalProtein * 10) / 10,
      totalFat: Math.round(totalFat * 10) / 10,
      totalCarbs: Math.round(totalCarbs * 10) / 10,
      proteinPercent,
      fatPercent,
      carbsPercent
    })
  },

  _loadDailyTarget() {
    const goals = storage.getCalorieGoals()
    if (goals && goals.dailyTarget) {
      this.setData({ dailyTarget: goals.dailyTarget })
    } else {
      // 尝试从用户资料计算
      const profile = storage.getUserProfile()
      if (profile) {
        const result = calorie.calculateAll(profile)
        this.setData({ dailyTarget: result.dailyTarget })
      }
    }
  },

  // ==================== 食物图标 ====================

  _getFoodIcon(foodName) {
    if (!foodName) return 'icon-kongpan'
    for (var key in FOOD_ICON_MAP) {
      if (foodName.indexOf(key) !== -1) return FOOD_ICON_MAP[key]
    }
    return 'icon-kongpan'
  },

  // ==================== 餐次折叠 ====================

  toggleMeal(e) {
    const type = e.currentTarget.dataset.type
    const sections = this.data.mealSections
    const idx = sections.findIndex(s => s.type === type)
    if (idx === -1) return

    const key = `mealSections[${idx}].expanded`
    this.setData({
      [key]: !sections[idx].expanded
    })
  },

  // ==================== 添加食物 ====================

  openAddFood(e) {
    var type = e.currentTarget.dataset.type;
    var config = MEAL_CONFIG[type];
    // 先设定餐次，再打开搜索（会自动加载分类）
    this.setData({
      currentMealType: type,
      currentMealLabel: config.name
    });
    this._initSearchPopup();
  },

  // FAB按钮 - 快速添加
  onFabAdd() {
    this._initSearchPopup();
  },

  _initSearchPopup: function() {
    var db = storage.getFoodDatabase();
    var cats = [];
    var seen = {};
    for (var i = 0; i < db.length; i++) {
      var cat = db[i].category || '其他';
      if (!seen[cat]) { seen[cat] = true; cats.push(cat); }
    }
    cats.sort();
    var foods = this._getFoodsByCat(db, cats[0] || '', '');

    this.setData({
      showSearchPopup: true,
      searchMode: 'category',
      searchKeyword: '',
      foodCategories: cats,
      activeCategory: cats[0] || '',
      categoryFoods: foods,
      selectedFood: null,
      selectedFoodIsFav: false,
      inputWeight: 100,
      calculatedNutrition: null,
      showCustomInput: false
    });
  },

  closeSearchPopup() {
    this.setData({
      showSearchPopup: false,
      selectedFood: null,
      searchKeyword: '',
      aiInput: '',
      aiFoods: [],
      aiError: '',
      aiLoading: false,
      foodCategories: [],
      activeCategory: '',
      categoryFoods: [],
      showCustomInput: false
    })
  },

  // === OtterLife 分类侧边栏 ===

  switchCategory: function(e) {
    var cat = e.currentTarget.dataset.category;
    var db = storage.getFoodDatabase();
    var keyword = this.data.searchKeyword;
    var foods = this._getFoodsByCat(db, cat, keyword);
    this.setData({
      activeCategory: cat,
      categoryFoods: foods,
      selectedFood: null
    });
  },

  _getFoodsByCat: function(db, category, keyword) {
    var result = [];
    var limit = 50;
    for (var i = 0; i < db.length && result.length < limit; i++) {
      var food = db[i];
      // 分类筛选
      if (category && food.category !== category) continue;
      // 关键词筛选
      if (keyword && food.foodName && food.foodName.indexOf(keyword) === -1) continue;
      // 分配 emoji
      food._icon = this._getFoodIcon(food.foodName);
      result.push(food);
    }
    return result;
  },

  _getFoodIcon: function(name) {
    if (!name) return 'icon-kongpan';
    for (var key in FOOD_ICON_MAP) {
      if (name.indexOf(key) !== -1) return FOOD_ICON_MAP[key];
    }
    return 'icon-kongpan';
  },

  // ==================== 搜索食物 ====================

  onSearchInput(e) {
    var keyword = e.detail.value.trim();
    var db = storage.getFoodDatabase();
    var cat = keyword ? '' : this.data.activeCategory; // 搜索时显示全部分类结果
    var foods = this._getFoodsByCat(db, cat, keyword);
    this.setData({
      searchKeyword: keyword,
      activeCategory: keyword ? '' : this.data.activeCategory,
      categoryFoods: foods,
      selectedFood: null
    });
  },

  clearSearch() {
    var db = storage.getFoodDatabase();
    var cat = this.data.foodCategories[0] || '';
    var foods = this._getFoodsByCat(db, cat, '');
    this.setData({
      searchKeyword: '',
      activeCategory: cat,
      categoryFoods: foods,
      selectedFood: null
    });
  },

  // ==================== AI 自然语言识别 ====================

  switchSearchMode: function(e) {
    var mode = e.currentTarget.dataset.mode;
    this.setData({
      searchMode: mode,
      aiInput: '',
      aiFoods: [],
      aiError: ''
    });
  },

  onAiInput: function(e) {
    this.setData({ aiInput: e.detail.value, aiError: '' });
  },

  submitAiParse: function() {
    var that = this;
    var input = this.data.aiInput.trim();
    if (!input) return;

    this.setData({ aiLoading: true, aiError: '', aiFoods: [] });

    aiParser.parseFoodText(input, this.data.currentMealType)
      .then(function(rawFoods) {
        var db = foodSearch.loadFoodDatabase();
        var matched = rawFoods.map(function(f) {
          var match = that._matchFoodInDb(db, f.name);
          // 优先用数据库精确值，匹配不到用 AI 估算值
          var energyPer100 = match ? match.energyKCal : (f.energy || 0);
          var proteinPer100 = match ? match.protein : (f.protein || 0);
          var fatPer100 = match ? match.fat : (f.fat || 0);
          var carbsPer100 = match ? match.CHO : (f.carbs || 0);
          return {
            name: f.name,
            weight: f.weight,
            meal: f.meal,
            _displayName: f.name,
            _icon: that._getFoodIcon(f.name),
            _matched: !!match,
            _foodCode: match ? match.foodCode : '',
            _energy: Math.round(energyPer100 * f.weight / 100),
            _energyPer100: energyPer100,
            _proteinPer100: proteinPer100,
            _fatPer100: fatPer100,
            _carbsPer100: carbsPer100,
            _protein: Math.round(proteinPer100 * f.weight / 100 * 10) / 10,
            _fat: Math.round(fatPer100 * f.weight / 100 * 10) / 10,
            _carbs: Math.round(carbsPer100 * f.weight / 100 * 10) / 10
          };
        });
        that.setData({ aiFoods: matched, aiLoading: false });
      })
      .catch(function(err) {
        that.setData({
          aiLoading: false,
          aiError: (err.message || 'AI识别失败')
        });
      });
  },

  _matchFoodInDb: function(db, name) {
    if (!db || !db.length) return null;
    // 精确匹配
    for (var i = 0; i < db.length; i++) {
      if (db[i].foodName === name) return db[i];
    }
    // 包含匹配
    for (var j = 0; j < db.length; j++) {
      if (db[j].foodName && db[j].foodName.indexOf(name) >= 0) return db[j];
    }
    // 反向包含匹配
    for (var k = 0; k < db.length; k++) {
      if (db[k].foodName && name.indexOf(db[k].foodName) >= 0) return db[k];
    }
    return null;
  },

  confirmAiFoods: function() {
    var that = this;
    var foods = this.data.aiFoods;
    var date = this.data.currentDate;
    var addedCount = 0;

    foods.forEach(function(f) {
      var foodItem = {
        foodName: f._displayName || f.name,
        foodCode: f._foodCode || '',
        weight: f.weight,
        energy: f._energy || 0,
        protein: f._protein || 0,
        fat: f._fat || 0,
        carbs: f._carbs || 0,
        mealType: that.data.currentMealType
      };
      storage.addFoodToDate(date, foodItem.mealType, foodItem);
      addedCount++;

      // 如果食物不在数据库中，自动添加
      if (!f._matched && f._displayName) {
        that._addFoodToDatabase(f);
      }
    });

    this._showToast('已添加 ' + addedCount + ' 种食物');
    this.setData({ aiInput: '', aiFoods: [], aiError: '' });
    this.closeSearchPopup();
    this._loadDayData(date);
  },

  /**
   * 将 AI 识别的新食物添加到食物数据库
   */
  _addFoodToDatabase: function(aiFood) {
    var db = storage.getFoodDatabase();
    var name = aiFood._displayName || aiFood.name;

    // 检查是否已存在（按名称精确匹配）
    for (var i = 0; i < db.length; i++) {
      if (db[i].foodName === name) return;  // 已存在，不重复添加
    }

    var newFood = {
      foodCode: 'ai_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      foodName: name,
      category: 'AI识别',
      edible: 100,
      energyKCal: aiFood._energyPer100 || 0,
      energyKJ: 0,
      protein: aiFood._proteinPer100 || 0,
      fat: aiFood._fatPer100 || 0,
      CHO: aiFood._carbsPer100 || 0,
      dietaryFiber: 0,
      water: 0,
      Ca: 0,
      Fe: 0,
      Zn: 0,
      Na: 0,
      remark: 'AI 识别添加'
    };

    db.push(newFood);
    storage.saveFoodDatabase(db);
  },

  clearAiResult: function() {
    this.setData({ aiInput: '', aiFoods: [], aiError: '' });
  },

  clearAiError: function() {
    this.setData({ aiError: '' });
  },

  // ==================== AI 结果编辑 ====================

  onAiItemTap: function(e) {
    var index = e.currentTarget.dataset.index;
    var item = this.data.aiFoods[index];
    if (!item) return;

    // 关闭之前的编辑
    if (this.data.editingAiIndex >= 0) {
      var prevKey = 'aiFoods[' + this.data.editingAiIndex + ']';
      var update = {};
      update[prevKey] = this.data.editingAiItem;
      this.setData(update);
    }

    // 打开编辑面板
    this.setData({
      editingAiIndex: index,
      editingAiItem: item,
      editWeight: item.weight,
      editEnergy: item._energyPer100 || 0,
      editProtein: item._proteinPer100 || 0,
      editFat: item._fatPer100 || 0,
      editCarbs: item._carbsPer100 || 0
    });
    this._recalcEditNutrition();
  },

  onEditAiName: function(e) {
    var item = this.data.editingAiItem;
    if (!item) return;
    item._displayName = e.detail.value;
    item.name = e.detail.value;
    this.setData({ editingAiItem: item });
  },

  setEditWeightPreset: function(e) {
    var w = parseInt(e.currentTarget.dataset.weight);
    this.setData({ editWeight: w });
    this._recalcEditNutrition();
  },

  onEditWeightInput: function(e) {
    var w = parseFloat(e.detail.value) || 0;
    this.setData({ editWeight: w });
    this._recalcEditNutrition();
  },

  onEditEnergyInput: function(e) {
    var v = parseFloat(e.detail.value) || 0;
    this.setData({ editEnergy: v });
    this._recalcEditNutrition();
  },

  onEditProteinInput: function(e) {
    var v = parseFloat(e.detail.value) || 0;
    this.setData({ editProtein: v });
    this._recalcEditNutrition();
  },

  onEditFatInput: function(e) {
    var v = parseFloat(e.detail.value) || 0;
    this.setData({ editFat: v });
    this._recalcEditNutrition();
  },

  onEditCarbsInput: function(e) {
    var v = parseFloat(e.detail.value) || 0;
    this.setData({ editCarbs: v });
    this._recalcEditNutrition();
  },

  _recalcEditNutrition: function() {
    var w = this.data.editWeight;
    var energy = this.data.editEnergy;
    var protein = this.data.editProtein;
    var fat = this.data.editFat;
    var carbs = this.data.editCarbs;

    this.setData({
      editCalcEnergy: Math.round(energy * w / 100),
      editCalcProtein: Math.round(protein * w / 100 * 10) / 10,
      editCalcFat: Math.round(fat * w / 100 * 10) / 10,
      editCalcCarbs: Math.round(carbs * w / 100 * 10) / 10
    });
  },

  saveEditedAiItem: function() {
    var index = this.data.editingAiIndex;
    if (index < 0) return;
    var item = this.data.editingAiItem;
    if (!item) return;

    var w = this.data.editWeight;
    var energyPer100 = this.data.editEnergy;
    var proteinPer100 = this.data.editProtein;
    var fatPer100 = this.data.editFat;
    var carbsPer100 = this.data.editCarbs;

    // 更新 item 的所有字段
    item.name = item._displayName || item.name;
    item.weight = w;
    item._energyPer100 = energyPer100;
    item._proteinPer100 = proteinPer100;
    item._fatPer100 = fatPer100;
    item._carbsPer100 = carbsPer100;
    item._energy = Math.round(energyPer100 * w / 100);
    item._protein = Math.round(proteinPer100 * w / 100 * 10) / 10;
    item._fat = Math.round(fatPer100 * w / 100 * 10) / 10;
    item._carbs = Math.round(carbsPer100 * w / 100 * 10) / 10;
    // 重新匹配数据库（如果名称变了可能现在能匹配上）
    var db = foodSearch.loadFoodDatabase();
    var match = this._matchFoodInDb(db, item._displayName || item.name);
    item._matched = !!match;
    item._foodCode = match ? match.foodCode : '';
    item._icon = this._getFoodIcon(item._displayName || item.name);

    var key = 'aiFoods[' + index + ']';
    var update = {};
    update[key] = item;
    update.editingAiIndex = -1;
    update.editingAiItem = null;
    this.setData(update);
    this._showToast('已保存修改');
  },

  cancelEditAiItem: function() {
    this.setData({
      editingAiIndex: -1,
      editingAiItem: null
    });
  },

  // ==================== 食物选择 ====================

  selectFood: function(e) {
    var food = e.currentTarget.dataset.food;
    var isFav = storage.isFavorite(food.foodCode);
    this.setData({
      selectedFood: food,
      selectedFoodIsFav: isFav,
      inputWeight: 100,
      showCustomInput: false
    })
    this._calculateNutrition()
  },

  deselectFood: function() {
    this.setData({
      selectedFood: null,
      selectedFoodIsFav: false,
      calculatedNutrition: null
    });
  },

  // ==================== 重量输入 ====================

  onWeightInput(e) {
    const weight = parseFloat(e.detail.value) || 0
    this.setData({ inputWeight: weight })
    this._calculateNutrition()
  },

  setWeightPreset(e) {
    const weight = parseInt(e.currentTarget.dataset.weight)
    this.setData({ inputWeight: weight })
    this._calculateNutrition()
  },

  _calculateNutrition() {
    const { selectedFood, inputWeight } = this.data
    if (!selectedFood || !inputWeight || inputWeight <= 0) {
      this.setData({ calculatedNutrition: null })
      return
    }

    const nutrition = calorie.calculateFoodNutrition(selectedFood, inputWeight)
    this.setData({ calculatedNutrition: nutrition })
  },

  // ==================== 确认添加 ====================

  confirmAddFood() {
    const { selectedFood, inputWeight, currentMealType, currentDate } = this.data
    if (!selectedFood || !inputWeight || inputWeight <= 0) return

    const nutrition = calorie.calculateFoodNutrition(selectedFood, inputWeight)

    const foodItem = {
      foodName: selectedFood.foodName,
      foodCode: selectedFood.foodCode || '',
      weight: inputWeight,
      energy: nutrition.energy,
      protein: nutrition.protein,
      fat: nutrition.fat,
      carbs: nutrition.carbs,
      mealType: currentMealType
    }

    storage.addFoodToDate(currentDate, currentMealType, foodItem)
    this._showToast(`已添加到${MEAL_CONFIG[currentMealType].name}`)
    this.closeSearchPopup()
    this._loadDayData(currentDate)
  },

  // ==================== 自定义食物输入 ====================

  openCustomInput() {
    this.setData({
      showCustomInput: true,
      selectedFood: null,
      customFoodName: '',
      customFoodCalories: '',
      customFoodWeight: ''
    })
  },

  closeCustomInput() {
    this.setData({ showCustomInput: false })
  },

  onCustomNameInput(e) {
    this.setData({ customFoodName: e.detail.value })
  },

  onCustomCalInput(e) {
    this.setData({ customFoodCalories: e.detail.value })
  },

  onCustomWeightInput(e) {
    this.setData({ customFoodWeight: e.detail.value })
  },

  confirmCustomFood() {
    const { customFoodName, customFoodCalories, customFoodWeight, currentMealType, currentDate } = this.data
    if (!customFoodName || !customFoodCalories) return

    const weight = parseFloat(customFoodWeight) || 100
    const energy = parseFloat(customFoodCalories) || 0

    const foodItem = {
      foodName: customFoodName,
      foodCode: 'custom_' + Date.now(),
      weight: weight,
      energy: energy,
      protein: 0,
      fat: 0,
      carbs: 0,
      mealType: currentMealType
    }

    storage.addFoodToDate(currentDate, currentMealType, foodItem)
    this._showToast(`已添加到${MEAL_CONFIG[currentMealType].name}`)
    this.closeSearchPopup()
    this._loadDayData(currentDate)
  },

  // ==================== 收藏 ====================

  toggleFav(e) {
    const food = e.currentTarget.dataset.food
    if (!food || !food.foodCode) return

    const isFav = storage.toggleFavorite({
      foodCode: food.foodCode,
      foodName: food.foodName,
      energyKCal: food.energyKCal || food.energy || 0,
      protein: food.protein || 0,
      fat: food.fat || 0,
      CHO: food.carbs || food.CHO || 0
    })

    this._showToast(isFav ? '已收藏' : '已取消收藏')
    this._loadDayData(this.data.currentDate)
  },

  toggleSelectedFav() {
    const { selectedFood } = this.data
    if (!selectedFood) return

    const isFav = storage.toggleFavorite({
      foodCode: selectedFood.foodCode,
      foodName: selectedFood.foodName,
      energyKCal: selectedFood.energyKCal,
      protein: selectedFood.protein,
      fat: selectedFood.fat,
      CHO: selectedFood.CHO
    })

    this.setData({ selectedFoodIsFav: isFav })
    this._showToast(isFav ? '已收藏' : '已取消收藏')
  },

  // ==================== 收藏弹窗 ====================

  openFavoritesPopup() {
    const favorites = storage.getFavorites()
    this.setData({
      showFavoritesPopup: true,
      favorites
    })
  },

  closeFavoritesPopup() {
    this.setData({ showFavoritesPopup: false })
  },

  addFromFavorite(e) {
    const food = e.currentTarget.dataset.food
    this.setData({
      showFavoritesPopup: false,
      showWeightPrompt: true,
      weightPromptFood: food,
      weightPromptValue: 100
    })
  },

  onWeightPromptInput(e) {
    this.setData({ weightPromptValue: parseFloat(e.detail.value) || 0 })
  },

  confirmWeightPrompt() {
    const { weightPromptFood, weightPromptValue, currentDate } = this.data
    if (!weightPromptFood || !weightPromptValue || weightPromptValue <= 0) return

    // 确定添加到哪个餐次 - 默认当前时间对应的餐次
    const mealType = this._getCurrentMealType()

    const nutrition = calorie.calculateFoodNutrition(weightPromptFood, weightPromptValue)

    const foodItem = {
      foodName: weightPromptFood.foodName,
      foodCode: weightPromptFood.foodCode,
      weight: weightPromptValue,
      energy: nutrition.energy,
      protein: nutrition.protein,
      fat: nutrition.fat,
      carbs: nutrition.carbs,
      mealType: mealType
    }

    storage.addFoodToDate(currentDate, mealType, foodItem)
    this._showToast(`已添加到${MEAL_CONFIG[mealType].name}`)
    this.setData({ showWeightPrompt: false, weightPromptFood: null })
    this._loadDayData(currentDate)
  },

  cancelWeightPrompt() {
    this.setData({ showWeightPrompt: false, weightPromptFood: null })
  },

  // ==================== 删除食物 ====================

  onFoodTouchStart() {
    // 预留长按删除
  },

  onFoodTouchEnd() {
    // 清除长按计时器
    if (this._longPressTimer) {
      clearTimeout(this._longPressTimer)
      this._longPressTimer = null
    }
  },

  onFoodLongPress(e) {
    const { id, type } = e.currentTarget.dataset
    this.setData({
      showDeleteConfirm: true,
      deleteTargetId: id,
      deleteTargetType: type
    })
  },

  confirmDelete() {
    const { deleteTargetId, currentDate } = this.data
    if (!deleteTargetId) return

    storage.removeFoodFromDate(currentDate, deleteTargetId)
    this._showToast('已删除')
    this.setData({ showDeleteConfirm: false, deleteTargetId: '', deleteTargetType: '' })
    this._loadDayData(currentDate)
  },

  cancelDelete() {
    this.setData({
      showDeleteConfirm: false,
      deleteTargetId: '',
      deleteTargetType: ''
    })
  },

  // ==================== 复制昨天 ====================

  copyYesterday() {
    const { currentDate, todayDate } = this.data
    const current = new Date(currentDate)
    current.setDate(current.getDate() - 1)
    const yesterday = this._formatDate(current)

    // 检查昨天是否有记录
    const yesterdayRecord = storage.getDayRecord(yesterday)
    if (!yesterdayRecord.foods || yesterdayRecord.foods.length === 0) {
      this._showToast('昨天没有饮食记录')
      return
    }

    // 如果是今天，确认是否覆盖
    if (currentDate === todayDate) {
      const todayRecord = storage.getDayRecord(todayDate)
      if (todayRecord.foods && todayRecord.foods.length > 0) {
        wx.showModal({
          title: '复制确认',
          content: '今天已有记录，复制昨天的记录会追加到今天，是否继续？',
          confirmText: '继续',
          cancelText: '取消',
          success: (res) => {
            if (res.confirm) {
              this._doCopyYesterday(yesterday, currentDate)
            }
          }
        })
        return
      }
    }

    this._doCopyYesterday(yesterday, currentDate)
  },

  _doCopyYesterday(fromDate, toDate) {
    storage.copyDayRecord(fromDate, toDate)
    this._showToast('已复制昨天的记录')
    this._loadDayData(toDate)
  },

  // ==================== 工具方法 ====================

  _formatDate(date) {
    const y = date.getFullYear()
    const m = String(date.getMonth() + 1).padStart(2, '0')
    const d = String(date.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  },

  _getCurrentMealType() {
    const hour = new Date().getHours()
    if (hour >= 6 && hour < 10) return 'breakfast'
    if (hour >= 11 && hour < 14) return 'lunch'
    if (hour >= 17 && hour < 20) return 'dinner'
    return 'snack'
  },

  _showToast(msg) {
    this.setData({ toastMsg: msg, toastShow: true })
    setTimeout(() => {
      this.setData({ toastShow: false })
    }, 1500)
  }
})