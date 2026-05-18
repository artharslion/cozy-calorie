/**
 * 食物数据库导入脚本
 * 
 * 使用方法：
 * 1. 将 GitHub 仓库中下载的 JSON 文件放入 data/raw/ 目录
 *    https://github.com/Sanotsu/china-food-composition-data/tree/main/json_data_vision_251206_Qwen2-5-VL-72B-Instruct
 * 2. 运行此脚本：node data/import-script.js
 * 3. 脚本会在 data/ 目录生成 food-database.js
 * 4. 将 food-database.js 复制到小程序项目中
 * 
 * 注意：此脚本需要在 Node.js 环境中运行，不在小程序运行时执行。
 */

const fs = require('fs');
const path = require('path');

const RAW_DIR = path.join(__dirname, 'raw');
const OUTPUT_FILE = path.join(__dirname, 'food-database.js');
const MAX_ITEMS_PER_CATEGORY = 200; // 每个分类最多导入多少条

function parseCategoryFromFilename(filename) {
  // merged_乳类及其制品-液态乳.json → 乳类
  const match = filename.match(/merged_(.+?)-/);
  if (match) return match[1];
  // 从食物编码推断
  return null;
}

function processFoodItem(item, category) {
  return {
    foodCode: item.foodCode || '',
    foodName: item.foodName || '',
    category: category || '其他',
    edible: parseFloat(item.edible) || 100,
    energyKCal: parseFloat(item.energyKCal) || 0,
    energyKJ: parseFloat(item.energyKJ) || 0,
    protein: parseFloat(item.protein) || 0,
    fat: parseFloat(item.fat) || 0,
    CHO: parseFloat(item.CHO) || 0,
    dietaryFiber: parseFloat(item.dietaryFiber) || 0,
    water: parseFloat(item.water) || 0,
    Ca: parseFloat(item.Ca) || 0,
    Fe: parseFloat(item.Fe) || 0,
    Zn: parseFloat(item.Zn) || 0,
    Na: parseFloat(item.Na) || 0,
    remark: item.remark || ''
  };
}

function main() {
  console.log('🔍 扫描 raw/ 目录...');

  if (!fs.existsSync(RAW_DIR)) {
    console.error('❌ 请先创建 data/raw/ 目录并将 JSON 文件放入其中');
    console.log('   下载地址: https://github.com/Sanotsu/china-food-composition-data');
    process.exit(1);
  }

  const files = fs.readdirSync(RAW_DIR).filter(f => f.endsWith('.json'));
  
  if (files.length === 0) {
    console.error('❌ data/raw/ 目录中没有 JSON 文件');
    process.exit(1);
  }

  console.log(`📂 找到 ${files.length} 个 JSON 文件`);

  const allFoods = [];
  const stats = {};

  for (const file of files) {
    const filePath = path.join(RAW_DIR, file);
    const raw = fs.readFileSync(filePath, 'utf-8');
    let data;

    try {
      data = JSON.parse(raw);
    } catch (e) {
      console.warn(`⚠️  跳过无效文件: ${file}`);
      continue;
    }

    const category = parseCategoryFromFilename(file);
    const items = Array.isArray(data) ? data : (data.data || data.items || []);
    const limitedItems = items.slice(0, MAX_ITEMS_PER_CATEGORY);

    for (const item of limitedItems) {
      allFoods.push(processFoodItem(item, category));
    }

    stats[category] = (stats[category] || 0) + limitedItems.length;
    console.log(`  ✅ ${file}: ${limitedItems.length} 条 (分类: ${category})`);
  }

  // 生成输出文件
  const output = `// 自动生成的食物数据库 - ${new Date().toISOString()}
// 数据来源: 中国食物成分表 (China Food Composition Tables)
// 总计: ${allFoods.length} 种食物

module.exports = ${JSON.stringify(allFoods, null, 2)};
`;

  fs.writeFileSync(OUTPUT_FILE, output, 'utf-8');

  console.log(`\n✨ 生成完成!`);
  console.log(`📊 总计 ${allFoods.length} 种食物`);
  console.log(`📁 输出文件: ${OUTPUT_FILE}`);
  console.log(`📏 文件大小: ${(fs.statSync(OUTPUT_FILE).size / 1024 / 1024).toFixed(2)} MB`);

  // 打印分类统计
  console.log(`\n📋 分类统计:`);
  Object.entries(stats)
    .sort((a, b) => b[1] - a[1])
    .forEach(([cat, count]) => {
      console.log(`  ${cat}: ${count} 条`);
    });
}

main();
