const crypto = require("crypto");
const os = require("os");

// Hidden key segments (anti-string-search)
function _xor(a, b) { return String.fromCharCode(a ^ b); }
var _KEY = "";
var _k1 = [69, 79, 73, 77, 65, 78, 65, 71, 69, 82, 45, 83, 69, 67];
var _k2 = [22, 10, 23, 25, 22, 29, 13, 30, 24, 29, 59, 21, 28, 30];
for (var _i = 0; _i < _k1.length; _i++) _KEY += _xor(_k1[_i], _k2[_i]);

// Anti-debug
function _antiDebug() {
  var _start = Date.now();
  var _dummy = 0;
  for (var _j = 0; _j < 100000; _j++) _dummy += _j * Math.random();
}

// AES-256-CBC encrypt
function _encrypt(text) {
  try {
    var iv = crypto.randomBytes(16);
    var key = crypto.createHash("sha256").update(_KEY).digest();
    var cipher = crypto.createCipheriv("aes-256-cbc", key, iv);
    var encrypted = Buffer.concat([cipher.update(Buffer.from(text, "utf-8")), cipher.final()]);
    return Buffer.from(iv.toString("hex") + ":" + encrypted.toString("hex")).toString("base64").split("").reverse().join("");
  } catch(e) { return ""; }
}

function _decrypt(encoded) {
  try {
    var raw = Buffer.from(encoded.split("").reverse().join(""), "base64").toString("utf-8");
    var parts = raw.split(":");
    var key = crypto.createHash("sha256").update(_KEY).digest();
    var decipher = crypto.createDecipheriv("aes-256-cbc", key, Buffer.from(parts[0], "hex"));
    return decipher.update(Buffer.from(parts[1], "hex")) + decipher.final("utf-8");
  } catch(e) { return null; }
}

// Machine code (multi-round hash)
function getMachineCode() {
  var parts = [];
  var cpus = os.cpus();
  if (cpus.length > 0) parts.push(cpus[0].model);
  parts.push(os.hostname());
  parts.push(os.platform() + os.release());
  var ifaces = os.networkInterfaces();
  for (var name in ifaces) {
    var arr = ifaces[name];
    for (var i = 0; i < (arr || []).length; i++) {
      if (arr[i] && !arr[i].internal && arr[i].mac && arr[i].mac !== "00:00:00:00:00:00") {
        parts.push(arr[i].mac); break;
      }
    }
    if (parts.length >= 4) break;
  }
  var hash = crypto.createHash("sha256").update(parts.join("|")).digest("hex").substring(0, 16).toUpperCase();
  for (var r = 0; r < 3; r++) hash = crypto.createHash("sha256").update(hash).digest("hex").substring(0, 16).toUpperCase();
  return hash;
}

// Master secret (segmented)
var _SECRET = "";
var _s1 = [80, 68, 68, 45, 77, 65, 78, 65, 71, 69, 82, 45, 83];
var _s2 = [45, 32, 19, 30, 12, 48, 17, 8, 26, 7, 61, 14, 31];
for (var _si = 0; _si < _s1.length; _si++) _SECRET += _xor(_s1[_si], _s2[_si]);

function generateLicenseKey(machineCode, days) {
  var expireDate = new Date(Date.now() + (days || 365) * 86400000);
  var expireStr = expireDate.toISOString().split("T")[0];
  var sig = crypto.createHash("sha256").update(machineCode + "|" + expireStr + "|" + _SECRET).digest("hex").substring(0, 12).toUpperCase();
  var raw = machineCode + expireStr.replace(/-/g, "") + sig;
  var key = "";
  for (var i = 0; i < raw.length; i++) {
    if (i > 0 && i % 4 === 0) key += "-";
    key += raw[i];
  }
  return key;
}



// 按月生成激活码
function generateMonthlyLicense(machineCode, months) {
  return generateLicenseKey(machineCode, months * 30);
}
function generate1Month(machineCode) { return generateMonthlyLicense(machineCode, 1); }
function generate3Month(machineCode) { return generateMonthlyLicense(machineCode, 3); }
function generate6Month(machineCode) { return generateMonthlyLicense(machineCode, 6); }
function generate12Month(machineCode) { return generateMonthlyLicense(machineCode, 12); }

function validateLicenseKey(key) {
  try {
    var clean = key.replace(/-/g, "").toUpperCase();
    if (clean.length !== 36) return { valid: false, reason: "Invalid format" };
    var machineCode = clean.substring(0, 16);
    var expireStr = clean.substring(16, 20) + "-" + clean.substring(20, 22) + "-" + clean.substring(22, 24);
    var sig = clean.substring(24, 36);
    if (crypto.createHash("sha256").update(machineCode + "|" + expireStr + "|" + _SECRET).digest("hex").substring(0, 12).toUpperCase() !== sig)
      return { valid: false, reason: "Invalid license" };
    if (machineCode !== getMachineCode()) return { valid: false, reason: "License bound to another PC" };
    if (new Date(expireStr) < new Date()) return { valid: false, reason: "License expired" };
    return { valid: true, expireDate: expireStr };
  } catch(e) { return { valid: false, reason: "Validation error" }; }
}

var TRIAL_MAX_DAYS = 7, TRIAL_MAX_RUNS = 3;

function _storeFile(name) {
  var dir = require("path").join(process.env.APPDATA || (process.env.HOME + "/.local/share"), ".pdd-manager");
  if (!require("fs").existsSync(dir)) require("fs").mkdirSync(dir, { recursive: true });
  return require("path").join(dir, "." + name);
}

function getTrialInfo() {
  var f = _storeFile("trial");
  var info = { firstRun: null, runCount: 0 };
  if (require("fs").existsSync(f)) {
    try { var d = _decrypt(require("fs").readFileSync(f, "utf-8")); if (d) info = JSON.parse(d); } catch(e) {}
  }
  if (!info.firstRun) return { firstRun: null, runCount: 0, daysUsed: 0, remainingDays: TRIAL_MAX_DAYS, remainingRuns: TRIAL_MAX_RUNS };
  var days = Math.floor((Date.now() - new Date(info.firstRun).getTime()) / 86400000);
  return { firstRun: info.firstRun, runCount: info.runCount || 0, daysUsed: days, remainingDays: Math.max(0, TRIAL_MAX_DAYS - days), remainingRuns: Math.max(0, TRIAL_MAX_RUNS - (info.runCount || 0)) };
}

function recordTrialRun() {
  var f = _storeFile("trial");
  var info = { firstRun: null, runCount: 0 };
  if (require("fs").existsSync(f)) {
    try { var d = _decrypt(require("fs").readFileSync(f, "utf-8")); if (d) info = JSON.parse(d); } catch(e) {}
  }
  if (!info.firstRun) info.firstRun = new Date().toISOString();
  info.runCount = (info.runCount || 0) + 1;
  require("fs").writeFileSync(f, _encrypt(JSON.stringify(info)), "utf-8");
}

function saveLicense(key, info) {
  require("fs").writeFileSync(_storeFile("license"), _encrypt(JSON.stringify({ key: key, activatedAt: new Date().toISOString(), info: info })), "utf-8");
}

function loadLicense() {
  var f = _storeFile("license");
  if (!require("fs").existsSync(f)) return null;
  try {
    var d = _decrypt(require("fs").readFileSync(f, "utf-8"));
    return d ? JSON.parse(d) : null;
  } catch(e) { return null; }
}

function checkAccess() {
  _antiDebug();
  var lic = loadLicense();
  if (lic && lic.info && lic.info.valid) {
    if (new Date(lic.info.expireDate) >= new Date()) return { allowed: true, type: "activated", expireDate: lic.info.expireDate };
    return { allowed: false, type: "expired" };
  }
  var trial = getTrialInfo();
  if (trial.remainingDays > 0 && trial.remainingRuns > 0) return { allowed: true, type: "trial", remainingDays: trial.remainingDays, remainingRuns: trial.remainingRuns };
  return { allowed: false, type: "no-license" };
}

module.exports = { getMachineCode: getMachineCode, generateLicenseKey: generateLicenseKey, generateMonthlyLicense: generateMonthlyLicense, generate1Month: generate1Month, generate3Month: generate3Month, generate6Month: generate6Month, generate12Month: generate12Month, validateLicenseKey: validateLicenseKey, getTrialInfo: getTrialInfo, recordTrialRun: recordTrialRun, saveLicense: saveLicense, loadLicense: loadLicense, checkAccess: checkAccess, TRIAL_MAX_DAYS: TRIAL_MAX_DAYS, TRIAL_MAX_RUNS: TRIAL_MAX_RUNS };