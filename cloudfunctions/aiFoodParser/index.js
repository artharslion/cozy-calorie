/**
 * AI 食物解析 — 微信云函数
 * 
 * 部署步骤：
 * 1. 在微信开发者工具中，右键 cloudfunctions/ 目录 → 新建 Node.js 云函数 → 命名 aiFoodParser
 * 2. 将本文件内容粘贴到 cloudfunctions/aiFoodParser/index.js
 * 3. 在云函数配置中设置环境变量：
 *    AI_PROVIDER = deepseek    （可选: deepseek / zhipu / qwen）
 *    AI_API_KEY  = sk-xxxxxxxx （你的 API Key）
 *    AI_MODEL    = deepseek-chat （可选）
 * 4. 右键 aiFoodParser → 上传并部署：云端安装依赖
 * 5. 在 app.js 中调用 wx.cloud.init({ env: '你的环境ID' })
 */

// 云函数环境变量（在云开发控制台设置，不要写死在这里）
// AI_PROVIDER: deepseek | zhipu | qwen
// AI_API_KEY:  sk-xxx
// AI_MODEL:    可选，默认自动匹配

var AI_CONFIG = {
  deepseek: {
    url: 'https://api.deepseek.com/v1/chat/completions',
    model: 'deepseek-chat'
  },
  zhipu: {
    url: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
    model: 'glm-4-flash'
  },
  qwen: {
    url: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
    model: 'qwen-turbo'
  }
};

var SYSTEM_PROMPT = '你是一个专业的食物营养分析助手。用户会用自然语言描述他们吃了什么。\n' +
  '请分析描述，提取每种食物，估算重量（克），并估算每100g的营养成分。\n' +
  '\n' +
  '规则：\n' +
  '1. 提取出每种食物名称和估算重量\n' +
  '2. 判断餐次：breakfast=早餐, lunch=午餐, dinner=晚餐, snack=加餐\n' +
  '3. 估算每100g的热量(kcal)、蛋白质(g)、脂肪(g)、碳水(g)\n' +
  '4. 常见食物的参考重量：一碗米饭≈200g，一个馒头≈100g，一个包子≈80g，一根油条≈70g，一个水煮蛋≈60g，一杯牛奶≈250g，一个苹果≈200g，一根香蕉≈120g，一份炒菜≈200g，一碗面条≈300g\n' +
  '5. 常见食物每100g营养参考（请尽量准确估算）：\n' +
  '   米饭：116kcal, 2.6g蛋白, 0.3g脂肪, 25.9g碳水\n' +
  '   馒头：223kcal, 7g蛋白, 1.1g脂肪, 44g碳水\n' +
  '   油条：386kcal, 6.9g蛋白, 17.6g脂肪, 50g碳水\n' +
  '   水煮蛋：144kcal, 13.3g蛋白, 8.8g脂肪, 2.8g碳水\n' +
  '   纯牛奶：65kcal, 3.3g蛋白, 3.6g脂肪, 4.9g碳水\n' +
  '   豆浆：31kcal, 3g蛋白, 1.6g脂肪, 1.2g碳水\n' +
  '   猪肉(肥瘦)：395kcal, 13.2g蛋白, 37g脂肪, 2.4g碳水\n' +
  '   牛肉：160kcal, 20g蛋白, 8.7g脂肪, 0.5g碳水\n' +
  '   鸡肉：167kcal, 19.3g蛋白, 9.4g脂肪, 1.3g碳水\n' +
  '   苹果：53kcal, 0.4g蛋白, 0.2g脂肪, 13.5g碳水\n' +
  '   香蕉：93kcal, 1.4g蛋白, 0.2g脂肪, 20.8g碳水\n' +
  '   番茄：20kcal, 0.9g蛋白, 0.2g脂肪, 3.3g碳水\n' +
  '   鸡蛋：144kcal, 13.3g蛋白, 8.8g脂肪, 2.8g碳水\n' +
  '   豆腐：81kcal, 8.1g蛋白, 3.7g脂肪, 4.2g碳水\n' +
  '   面包：312kcal, 8.3g蛋白, 5.1g脂肪, 58.6g碳水\n' +
  '   面条：284kcal, 8.3g蛋白, 0.7g脂肪, 61.9g碳水\n' +
  '   包子：227kcal, 7.3g蛋白, 7.5g脂肪, 30.6g碳水\n' +
  '   饺子：240kcal, 9g蛋白, 11g脂肪, 24g碳水\n' +
  '   炒青菜：45kcal, 2g蛋白, 3g脂肪, 3g碳水\n' +
  '   红烧肉：305kcal, 10g蛋白, 28g脂肪, 5g碳水\n' +
  '   番茄炒蛋：85kcal, 4g蛋白, 5g脂肪, 6g碳水\n' +
  '   鱼香肉丝：120kcal, 8g蛋白, 8g脂肪, 5g碳水\n' +
  '   宫保鸡丁：130kcal, 10g蛋白, 7g脂肪, 6g碳水\n' +
  '   （其他食物请根据常识合理估算）\n' +
  '\n' +
  '请严格返回JSON数组，不要任何其他文字：\n' +
  '[{"name":"食物名称","weight":重量克,"meal":"meal类型","energy":每100g千卡,"protein":每100g蛋白克,"fat":每100g脂肪克,"carbs":每100g碳水克}]';

exports.main = async function(event, context) {
  var text = event.text || '';
  var mealType = event.mealType || 'lunch';

  if (!text) {
    return { error: '请输入饮食描述', foods: [] };
  }

  // 从环境变量读取配置
  var provider = process.env.AI_PROVIDER || 'deepseek';
  var apiKey = process.env.AI_API_KEY;
  var model = process.env.AI_MODEL || AI_CONFIG[provider].model;

  if (!apiKey) {
    return { error: '云函数未配置 AI_API_KEY 环境变量。请在云开发控制台设置。', foods: [] };
  }

  var config = AI_CONFIG[provider];
  if (!config) {
    return { error: '不支持的AI平台: ' + provider, foods: [] };
  }

  try {
    var response = await callAI(config.url, apiKey, model, text);
    var foods = parseResponse(response);
    return { foods: foods };
  } catch (e) {
    return { error: 'AI调用失败: ' + e.message, foods: [] };
  }
};

/**
 * 调用 AI API
 */
function callAI(url, apiKey, model, userText) {
  return new Promise(function(resolve, reject) {
    // 使用云函数内置的 HTTP 请求能力
    var https = require('https');
    var urlModule = require('url');
    var parsedUrl = urlModule.parse(url);

    var postData = JSON.stringify({
      model: model,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userText }
      ],
      temperature: 0.1,
      max_tokens: 1000
    });

    var options = {
      hostname: parsedUrl.hostname,
      path: parsedUrl.path,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + apiKey,
        'Content-Length': Buffer.byteLength(postData)
      },
      timeout: 25000
    };

    var req = https.request(options, function(res) {
      var body = '';
      res.on('data', function(chunk) { body += chunk; });
      res.on('end', function() {
        try {
          var data = JSON.parse(body);
          if (data.choices && data.choices[0]) {
            resolve(data.choices[0].message.content);
          } else {
            reject(new Error('AI返回异常: ' + body.substring(0, 200)));
          }
        } catch (e) {
          reject(new Error('解析AI响应失败'));
        }
      });
    });

    req.on('error', function(e) { reject(e); });
    req.on('timeout', function() { req.destroy(); reject(new Error('请求超时')); });
    req.write(postData);
    req.end();
  });
}

/**
 * 解析 AI 返回的食物列表
 */
function parseResponse(content) {
  content = (content || '').replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();

  try {
    var foods = JSON.parse(content);
    if (Array.isArray(foods)) {
      return foods.map(normalizeFood).filter(function(f) { return f.name && f.weight > 0; });
    }
  } catch (e) {
    var match = content.match(/\[[\s\S]*\]/);
    if (match) {
      try {
        return JSON.parse(match[0]).map(normalizeFood).filter(function(f) { return f.name && f.weight > 0; });
      } catch (e2) {}
    }
  }

  throw new Error('AI 返回格式无法解析: ' + content.substring(0, 100));
}

function normalizeFood(f) {
  return {
    name: f.name || f.foodName || '',
    weight: Math.round(parseFloat(f.weight) || 100),
    meal: f.meal || 'lunch',
    energy: parseFloat(f.energy) || 0,
    protein: parseFloat(f.protein) || 0,
    fat: parseFloat(f.fat) || 0,
    carbs: parseFloat(f.carbs) || 0
  };
}
