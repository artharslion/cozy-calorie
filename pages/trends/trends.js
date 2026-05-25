// Cozy卡路里 - 趋势分析页逻辑
const storage = require('../../utils/storage.js');
const app = getApp();

Page({
  data: {
    // 摘要数据
    currentWeight: '--',
    targetWeight: '--',
    weightLost: 0,

    // 图表数据
    hasWeightData: false,
    chartDays: 90,

    // 统计数据
    totalDays: 0,
    avgCalories: '--',
    avgWater: '--',

    // 历史列表
    historyList: []
  },

  onLoad() {
    this.loadPageData();
  },

  onShow() {
    this.loadPageData();
  },

  onReady() {
    // Canvas needs to be drawn after onReady
    if (this.data.hasWeightData) {
      this.drawChart();
    }
  },

  // === 加载页面数据 ===
  loadPageData() {
    var profile = app.globalData.userProfile || storage.getUserProfile();
    var historyData = storage.getHistorySummary(90);

    // 找到有体重数据的条目（日期升序，最早→最新）
    var weightEntries = historyData.filter(function(d) { return d.weight != null; });
    weightEntries.reverse(); // 反转为日期升序：最早在前，最新在后

    // 摘要数据
    var currentWeight = profile ? profile.currentWeight : null;
    var targetWeight = profile ? profile.targetWeight : null;

    // 实际减重 = 初始体重 - 最新体重
    var weightLost = 0;
    var displayWeight = currentWeight;
    if (weightEntries.length > 0) {
      displayWeight = weightEntries[weightEntries.length - 1].weight; // 最新体重
      var firstWeight = weightEntries[0].weight; // 最早记录体重
      weightLost = Math.max(0, +(firstWeight - displayWeight).toFixed(1));
    } else if (currentWeight) {
      // 还没记录过体重，用初始值
      displayWeight = currentWeight;
      weightLost = 0;
    }

    // 统计数据
    const totalDays = historyData.length;
    const daysWithCal = historyData.filter(d => d.calories > 0);
    const avgCalories = daysWithCal.length > 0
      ? Math.round(daysWithCal.reduce((s, d) => s + d.calories, 0) / daysWithCal.length)
      : '--';
    const daysWithWater = historyData.filter(d => d.water > 0);
    const avgWater = daysWithWater.length > 0
      ? Math.round(daysWithWater.reduce((s, d) => s + d.water, 0) / daysWithWater.length)
      : '--';

    // 历史列表格式化
    const historyList = historyData.map(item => {
      const dateObj = new Date(item.date + 'T00:00:00');
      const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
      return {
        ...item,
        dateDisplay: item.date.slice(5), // MM-DD
        weekday: '周' + weekdays[dateObj.getDay()]
      };
    });

    this.setData({
      currentWeight: displayWeight || '--',
      targetWeight: targetWeight || '--',
      weightLost: weightLost,
      hasWeightData: weightEntries.length > 0,
      chartDays: Math.min(90, historyData.length || 90),
      totalDays,
      avgCalories: avgCalories === '--' ? '--' : avgCalories,
      avgWater: avgWater === '--' ? '--' : avgWater,
      historyList
    });

    // Store weight data for chart drawing
    this._weightData = weightEntries;
    this._targetWeight = targetWeight;

    // Draw chart if canvas is ready
    if (weightEntries.length > 0) {
      setTimeout(() => this.drawChart(), 100);
    }
  },

  // === 绘制体重趋势图 ===
  drawChart() {
    const data = this._weightData;
    if (!data || data.length === 0) return;

    const targetWeight = this._targetWeight;
    const query = wx.createSelectorQuery();
    query.select('#weightChart').fields({ node: true, size: true }).exec((res) => {
      if (!res || !res[0] || !res[0].node) return;

      const canvas = res[0].node;
      const ctx = canvas.getContext('2d');
      const dpr = wx.getSystemInfoSync().pixelRatio;

      const canvasWidth = res[0].width;
      const canvasHeight = res[0].height;

      canvas.width = canvasWidth * dpr;
      canvas.height = canvasHeight * dpr;
      ctx.scale(dpr, dpr);

      this.drawWeightChart(canvas, ctx, canvasWidth, canvasHeight, data, targetWeight);
    });
  },

  drawWeightChart(canvas, ctx, width, height, data, targetWeight) {
    // Chart area padding
    const padLeft = 52;
    const padRight = 20;
    const padTop = 20;
    const padBottom = 36;

    const chartW = width - padLeft - padRight;
    const chartH = height - padTop - padBottom;

    // 1. Calculate ranges
    const weights = data.map(d => d.weight).filter(w => w != null);
    const allValues = targetWeight ? [...weights, targetWeight] : weights;
    const minW = Math.floor(Math.min(...allValues) - 2);
    const maxW = Math.ceil(Math.max(...allValues) + 2);
    const rangeW = maxW - minW || 1;

    // Helper: data point to canvas coords
    const toX = (index) => padLeft + (data.length === 1 ? chartW / 2 : (index / (data.length - 1)) * chartW);
    const toY = (w) => padTop + chartH - ((w - minW) / rangeW) * chartH;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // 2. Draw grid lines (horizontal)
    const gridCount = 5;
    ctx.strokeStyle = '#F0F0F0';
    ctx.lineWidth = 1;
    for (let i = 0; i <= gridCount; i++) {
      const w = minW + (rangeW * i) / gridCount;
      const y = toY(w);
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(width - padRight, y);
      ctx.stroke();
    }

    // 3. Draw Y-axis labels
    ctx.fillStyle = '#999999';
    ctx.font = '10px -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let i = 0; i <= gridCount; i++) {
      const w = minW + (rangeW * i) / gridCount;
      const y = toY(w);
      ctx.fillText(w.toFixed(1), padLeft - 8, y);
    }

    // 4. Draw X-axis labels (show every Nth date to avoid crowding)
    const maxLabels = 6;
    const labelStep = Math.max(1, Math.ceil(data.length / maxLabels));
    ctx.fillStyle = '#999999';
    ctx.font = '10px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let i = 0; i < data.length; i++) {
      if (i % labelStep === 0 || i === data.length - 1) {
        const x = toX(i);
        const dateStr = data[i].date.slice(5); // MM-DD
        ctx.fillText(dateStr, x, padTop + chartH + 8);
      }
    }

    // 5. Draw target weight line (dashed, green)
    if (targetWeight && targetWeight >= minW && targetWeight <= maxW) {
      const targetY = toY(targetWeight);
      ctx.save();
      ctx.strokeStyle = '#16A34A';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(padLeft, targetY);
      ctx.lineTo(width - padRight, targetY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Target label
      ctx.fillStyle = '#16A34A';
      ctx.font = '10px -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText('目标 ' + targetWeight + 'kg', padLeft + 4, targetY - 4);
    }

    // 7. Draw gradient area fill under line
    if (data.length > 1) {
      const gradient = ctx.createLinearGradient(0, padTop, 0, padTop + chartH);
      gradient.addColorStop(0, 'rgba(34, 197, 94, 0.25)');
      gradient.addColorStop(1, 'rgba(34, 197, 94, 0.02)');

      ctx.beginPath();
      ctx.moveTo(toX(0), toY(data[0].weight));
      for (let i = 1; i < data.length; i++) {
        ctx.lineTo(toX(i), toY(data[i].weight));
      }
      ctx.lineTo(toX(data.length - 1), padTop + chartH);
      ctx.lineTo(toX(0), padTop + chartH);
      ctx.closePath();
      ctx.fillStyle = gradient;
      ctx.fill();
    }

    // 6. Draw data line + points
    ctx.strokeStyle = '#22C55E';
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < data.length; i++) {
      const x = toX(i);
      const y = toY(data[i].weight);
      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();

    // Draw data points
    for (let i = 0; i < data.length; i++) {
      const x = toX(i);
      const y = toY(data[i].weight);

      // Outer circle (white border)
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
ctx.strokeStyle = '#22C55E';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Render
    ctx.draw();
  },

  // === 历史卡片点击 ===
  onHistoryCardTap(e) {
    const date = e.currentTarget.dataset.date;
    wx.showToast({
      title: `${date} 详情`,
      icon: 'none',
      duration: 1500
    });
  },

  // === 清除所有数据（测试用） ===
  onResetData: function() {
    var that = this;
    wx.showModal({
      title: '⚠️ 确认清除',
      content: '将清除所有记录、收藏、设置数据，回到初始设置页。此操作不可撤销！',
      confirmText: '确认清除',
      confirmColor: '#EF4444',
      cancelText: '取消',
      success: function(res) {
        if (res.confirm) {
          storage.resetAllData();
          wx.reLaunch({ url: '/pages/setup/setup' });
        }
      }
    });
  }
});