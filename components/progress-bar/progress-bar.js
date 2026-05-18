// 热量进度环组件
Component({
  properties: {
    // 已摄入热量
    consumed: {
      type: Number,
      value: 0
    },
    // 目标热量
    goal: {
      type: Number,
      value: 2000
    }
  },

  data: {
    percentage: 0,
    progressDeg: 0,
    remaining: 0,
    ringColor: '#22C55E'
  },

  observers: {
    'consumed, goal': function(consumed, goal) {
      this.updateProgress(consumed, goal);
    }
  },

  lifetimes: {
    attached() {
      this.updateProgress(this.properties.consumed, this.properties.goal);
    }
  },

  methods: {
    updateProgress(consumed, goal) {
      const safeGoal = goal || 2000;
      const pct = Math.min(Math.round((consumed / safeGoal) * 100), 100);
      const deg = (pct / 100) * 360;
      const remaining = safeGoal - consumed;

      // 颜色：正常紫，接近目标橙，超标粉红
      let ringColor = '#22C55E';
      if (pct >= 100) ringColor = '#EF4444';
      else if (pct >= 85) ringColor = '#F59E0B';

      this.setData({
        percentage: pct,
        progressDeg: deg,
        remaining: remaining,
        ringColor: ringColor
      });
    }
  }
});
