// 饮水追踪组件
Component({
  properties: {
    // 已饮水 (ml)
    current: {
      type: Number,
      value: 0
    },
    // 单次增加量 (ml)
    increment: {
      type: Number,
      value: 250
    },
    // 每日目标 (ml)
    goal: {
      type: Number,
      value: 2000
    }
  },

  data: {
    total: 2000,
    filled: 0,
    glasses: []
  },

  observers: {
    'current, goal': function(current, goal) {
      this.updateGlasses(current, goal);
    }
  },

  lifetimes: {
    attached() {
      this.updateGlasses(this.properties.current, this.properties.goal);
    }
  },

  methods: {
    updateGlasses(current, goal) {
      const total = goal || 2000;
      const inc = this.properties.increment || 250;
      const glassCount = Math.ceil(total / inc);
      const filledCount = Math.floor(current / inc);
      
      const glasses = [];
      for (let i = 0; i < glassCount; i++) {
        glasses.push({
          filled: i < filledCount,
          label: inc
        });
      }

      this.setData({
        total,
        filled: current,
        glasses
      });
    },

    onTapGlass(e) {
      const index = e.currentTarget.dataset.index;
      const inc = this.properties.increment;
      const currentFilled = (index + 1) * inc;
      
      if (currentFilled > this.data.filled) {
        // 增加到这个杯子的水位
        const newAmount = currentFilled;
        this.setData({ filled: newAmount });
        this.triggerEvent('change', { amount: newAmount });
      }
    },

    onAddWater() {
      const newAmount = this.data.filled + this.properties.increment;
      this.setData({ filled: newAmount });
      this.triggerEvent('change', { amount: newAmount });
    },

    onReset() {
      this.setData({ filled: 0 });
      this.triggerEvent('change', { amount: 0 });
    }
  }
});
