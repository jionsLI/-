/**
 * 多店铺 Profile 管理器
 * 支持多个店铺的 Chrome 用户数据目录切换
 * 每个店铺独立登录态，互不干扰
 */
const fs = require("fs");
const path = require("path");
const config = require("../config");

var PROFILES_DIR = path.join(__dirname, "..", "store-profiles");

function ensureProfilesDir() {
  if (!fs.existsSync(PROFILES_DIR)) {
    fs.mkdirSync(PROFILES_DIR, { recursive: true });
  }
}

/**
 * 获取所有店铺 profile 列表
 */
function listProfiles() {
  ensureProfilesDir();
  var profiles = {};
  // 读取默认配置
  if (config.stores && config.stores.profiles) {
    for (var name in config.stores.profiles) {
      profiles[name] = { path: config.stores.profiles[name], isDefault: name === "default" };
    }
  }
  // 读取 profiles 目录
  var dirs = fs.readdirSync(PROFILES_DIR, { withFileTypes: true });
  dirs.forEach(function(d) {
    if (d.isDirectory() && !profiles[d.name]) {
      profiles[d.name] = { path: path.join(PROFILES_DIR, d.name), isDefault: false };
    }
  });
  return profiles;
}

/**
 * 创建新店铺 profile
 */
function createProfile(storeName, chromeProfilePath) {
  ensureProfilesDir();
  var profilePath = chromeProfilePath || path.join(PROFILES_DIR, storeName);
  if (!fs.existsSync(profilePath)) {
    fs.mkdirSync(profilePath, { recursive: true });
  }
  // 保存 profile 信息
  var info = {
    name: storeName,
    createdAt: new Date().toISOString(),
    path: profilePath,
  };
  fs.writeFileSync(path.join(profilePath, ".store-info.json"), JSON.stringify(info, null, 2), "utf-8");
  return info;
}

/**
 * 选择店铺
 */
function selectProfile(storeName) {
  var profiles = listProfiles();
  if (profiles[storeName]) {
    return profiles[storeName];
  }
  // 回退到默认
  if (profiles["default"]) return profiles["default"];
  return null;
}

/**
 * 更新配置中的当前店铺
 */
function setCurrentStore(storeName) {
  var profiles = listProfiles();
  if (profiles[storeName]) {
    config.stores.current = storeName;
    config.chrome.userDataDir = profiles[storeName].path;
    console.log("[多店铺] 切换到店铺: " + storeName);
    return true;
  }
  console.log("[多店铺] ❌ 店铺不存在: " + storeName);
  return false;
}

module.exports = {
  listProfiles, createProfile, selectProfile, setCurrentStore,
  getProfilesDir: function() { return PROFILES_DIR; },
};
