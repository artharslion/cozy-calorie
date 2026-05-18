// 食物记录卡片组件
Component({
  properties: {
    food: {
      type: Object,
      value: {}
    },
    mealType: {
      type: String,
      value: 'snack'
    },
    showDelete: {
      type: Boolean,
      value: true
    }
  },

  data: {
    mealIcons: {
      breakfast: '🍳',
      lunch: '🍱',
      dinner: '🥘',
      snack: '🍪'
    },
    mealIcon: '🍪',
    swiped: false
  },

  observers: {
    'mealType': function(type) {
      this.setData({
        mealIcon: this.data.mealIcons[type] || '🍽️'
      });
    }
  },

  lifetimes: {
    attached() {
      this.setData({
        mealIcon: this.data.mealIcons[this.properties.mealType] || '🍽️'
      });
    }
  },

  methods: {
    onDelete() {
      this.triggerEvent('delete', { food: this.properties.food });
    },

    onTouchStart(e) {
      this._startX = e.touches[0].clientX;
    },

    onTouchMove(e) {
      const deltaX = e.touches[0].clientX - this._startX;
      if (deltaX < -30) {
        this.setData({ swiped: true });
      } else if (deltaX > 30) {
        this.setData({ swiped: false });
      }
    },

    onTap() {
      this.triggerEvent('tap', { food: this.properties.food });
    }
  }
});
