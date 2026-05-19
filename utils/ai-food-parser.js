/**
 * AI 食物解析模块（直接调用版）
 * 
 * 使用智谱 GLM-4-Flash（免费）直接解析食物描述。
 * 首次使用前在微信公众平台 → 开发管理 → 服务器域名
 * 把 https://open.bigmodel.cn 加入 request 合法域名。
 */

// ========== 配置（改这里） ==========
var AI_CONFIG = {
  provider: 'zhipu',             // zhipu | deepseek | qwen
  apiKey: '72779a70e78849eaa39727e77a92cd1a.2k29eKuyVIeCPGL0',                     // 填你的 API Key
  model: 'glm-4-flash'           // glm-4-flash（免费）
};

var API_URLS = {
  zhipu: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
  deepseek: 'https://api.deepseek.com/v1/chat/completions',
  qwen: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions'
};

// ========== AI 提示词 ==========
var SYSTEM_PROMPT = [
  '你是一个食物营养分析助手。分析用户的饮食描述，返回JSON。',
  '',
  '规则：',
  '1. 提取每种食物、估算重量(克)、判断餐次',
  '2. 估算每100g的营养：热量(kcal)、蛋白质(g)、脂肪(g)、碳水(g)',
  '3. 餐次：breakfast/lunch/dinner/snack',
  '4. 常见重量参考：米饭一碗200g、馒头100g、包子80g、油条70g、水煮蛋60g、牛奶一杯250g、苹果200g、香蕉120g、炒菜一份200g、面条一碗300g',
  '5. 常见营养参考：米饭116kcal/2.6蛋白/0.3脂肪/25.9碳水，馒头223/7/1.1/44，油条386/6.9/17.6/50，水煮蛋144/13.3/8.8/2.8，牛奶65/3.3/3.6/4.9，豆浆31/3/1.6/1.2，猪肉395/13.2/37/2.4，牛肉160/20/8.7/0.5，鸡肉167/19.3/9.4/1.3，苹果53/0.4/0.2/13.5，香蕉93/1.4/0.2/20.8，番茄20/0.9/0.2/3.3，豆腐81/8.1/3.7/4.2，面包312/8.3/5.1/58.6，面条284/8.3/0.7/61.9，包子227/7.3/7.5/30.6，饺子240/9/11/24，炒青菜45/2/3/3，红烧肉305/10/28/5，番茄炒蛋85/4/5/6，宫保鸡丁130/10/7/6',
  '',
  '严格返回JSON数组：',
  '[{"name":"食物名","weight":克,"meal":"餐次","energy":每100g千卡,"protein":每100g蛋白,"fat":每100g脂肪,"carbs":每100g碳水}]'
].join('\n');

// ========== 公开 API ==========

/**
 * 解析食物描述
 */
function parseFoodText(userInput, mealType) {
  return new Promise(function(resolve, reject) {
    if (!AI_CONFIG.apiKey) {
      reject(new Error('请在 utils/ai-food-parser.js 中设置 apiKey'));
      return;
    }

    var mealNames = { breakfast: '早餐', lunch: '午餐', dinner: '晚餐', snack: '加餐' };
    var text = userInput;
    if (mealType && mealNames[mealType]) {
      text += '（这是' + mealNames[mealType] + '）';
    }

    var url = API_URLS[AI_CONFIG.provider];
    var body = {
      model: AI_CONFIG.model,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: text }
      ],
      temperature: 0.1,
      max_tokens: 1000
    };

    wx.request({
      url: url,
      method: 'POST',
      header: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + AI_CONFIG.apiKey
      },
      data: body,
      timeout: 20000,
      success: function(res) {
        if (res.statusCode !== 200) {
          reject(new Error('AI 请求失败: HTTP ' + res.statusCode));
          return;
        }
        try {
          var content = res.data.choices[0].message.content;
          // 去除 markdown 代码块标记
          content = content.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();
          // 去除 JSON 中的注释（AI 有时会加 // 注释）
          content = content.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
          content = content.trim();
          var foods = JSON.parse(content);
          if (!Array.isArray(foods)) throw new Error('格式错误');
          var result = foods.map(function(f) {
            return {
              name: f.name || f.foodName || '',
              weight: Math.round(parseFloat(f.weight) || 100),
              meal: f.meal || mealType,
              energy: parseFloat(f.energy) || 0,
              protein: parseFloat(f.protein) || 0,
              fat: parseFloat(f.fat) || 0,
              carbs: parseFloat(f.carbs) || 0
            };
          }).filter(function(f) { return f.name && f.weight > 0; });
          resolve(result);
        } catch (e) {
          // 尝试提取 JSON 数组（去除注释后解析）
          var match = content.match(/\[[\s\S]*\]/);
          if (match) {
            var cleanJson = match[0].replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').trim();
            try { resolve(JSON.parse(cleanJson)); return; } catch (e2) {}
          }

          console.error('解析失败: ' + content)
          reject(new Error('解析失败: ' + content.substring(0, 100)));
        }
      },
      fail: function(err) {
        var msg = err.errMsg || '';
        if (msg.indexOf('url not in domain') >= 0) {
          msg = '请将 ' + url + ' 加入服务器域名白名单';
        }
        reject(new Error(msg));
      }
    });
  });
}

/**
 * AI 估算运动消耗卡路里
 * @param {string} exerciseDesc - 运动描述，如 "跑步30分钟"
 * @param {number} weightKg - 当前体重kg
 */
function estimateExerciseCalories(exerciseDesc, weightKg) {
  return new Promise(function(resolve, reject) {
    if (!AI_CONFIG.apiKey) {
      // 无 AI 时用简单公式估算
      resolve(estimateByFormula(exerciseDesc, weightKg));
      return;
    }

    var prompt = '根据运动类型、体重和时长，估算消耗的卡路里。\n' +
      '运动：' + exerciseDesc + '\n' +
      '体重：' + weightKg + 'kg\n\n' +
      '请仅返回一个数字（千卡），不要任何其他文字。\n' +
      '参考：跑步(8km/h)≈8MET，快走≈5MET，游泳≈7MET，骑行≈6MET，跳绳≈10MET，瑜伽≈3MET，力量训练≈5MET\n' +
      '公式：卡路里 = MET × 体重kg × 小时';

    var url = API_URLS[AI_CONFIG.provider];
    wx.request({
      url: url,
      method: 'POST',
      header: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + AI_CONFIG.apiKey
      },
      data: {
        model: AI_CONFIG.model,
        messages: [
          { role: 'system', content: '你是一个运动热量计算专家。严格只返回数字。' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.1,
        max_tokens: 20
      },
      timeout: 15000,
      success: function(res) {
        try {
          var text = res.data.choices[0].message.content.replace(/[^0-9]/g, '');
          var cal = parseInt(text) || 0;
          resolve(cal);
        } catch (e) {
          resolve(estimateByFormula(exerciseDesc, weightKg));
        }
      },
      fail: function() {
        resolve(estimateByFormula(exerciseDesc, weightKg));
      }
    });
  });
}

/**
 * 简单公式估算（AI 不可用时 fallback）
 */
function estimateByFormula(desc, weight) {
  var duration = 30;
  var match = desc.match(/(\d+)\s*分/);
  if (match) duration = parseInt(match[1]);

  var met = 5; // 默认中等强度
  var d = desc.toLowerCase();
  if (d.indexOf('跑') >= 0) met = 8;
  else if (d.indexOf('游泳') >= 0) met = 7;
  else if (d.indexOf('跳绳') >= 0) met = 10;
  else if (d.indexOf('骑行') >= 0 || d.indexOf('骑车') >= 0 || d.indexOf('单车') >= 0) met = 6;
  else if (d.indexOf('快走') >= 0) met = 5;
  else if (d.indexOf('散步') >= 0 || d.indexOf('走路') >= 0) met = 3;
  else if (d.indexOf('瑜伽') >= 0) met = 3;
  else if (d.indexOf('力量') >= 0 || d.indexOf('举重') >= 0 || d.indexOf('器械') >= 0) met = 5;
  else if (d.indexOf('篮球') >= 0 || d.indexOf('足球') >= 0) met = 7;
  else if (d.indexOf('羽毛球') >= 0 || d.indexOf('网球') >= 0) met = 6;

  return Math.round(met * weight * (duration / 60));
}

module.exports = {
  parseFoodText: parseFoodText,
  estimateExerciseCalories: estimateExerciseCalories
};
