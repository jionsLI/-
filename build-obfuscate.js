const fs = require("fs");
const path = require("path");
const JavaScriptObfuscator = require("javascript-obfuscator");

const srcDir = path.join(__dirname, "src");
const distDir = path.join(__dirname, "dist-obfuscated");

const obfuscateFiles = [
  { name: "license.js", level: "high" } // only license.js needs obfuscation
  // { name: "config.js", level: "low" },
  // { name: "engine.js", level: "medium" },
];

const copyFiles = [
  "chrome-launcher.js", "human-simulator.js", "output.js",
  "index.html", "styles.css", "renderer.js",
  "engine.js", "config.js",
];

const collectorFiles = ["dashboard.js", "orders.js", "goods.js", "aftersales.js", "finance.js"];

const optsHigh = {
  compact: true,
  controlFlowFlattening: true,
  controlFlowFlatteningThreshold: 0.7,
  deadCodeInjection: true,
  deadCodeInjectionThreshold: 0.3,
  disableConsoleOutput: false,
  identifierNamesGenerator: "hexadecimal",
  numbersToExpressions: true,
  simplify: true,
  splitStrings: true,
  splitStringsChunkLength: 10,
  stringArray: true,
  stringArrayCallsTransform: true,
  stringArrayEncoding: ["base64"],
  stringArrayIndexShift: true,
  stringArrayRotate: true,
  stringArrayShuffle: true,
  stringArrayWrappersCount: 5,
  stringArrayWrappersChainedCalls: true,
  stringArrayWrappersParametersMaxCount: 4,
  stringArrayWrappersType: "function",
  stringArrayThreshold: 0.7,
  target: "node",
  transformObjectKeys: true,
};

const optsMedium = {
  compact: true,
  controlFlowFlattening: true,
  controlFlowFlatteningThreshold: 0.5,
  deadCodeInjection: false,
  identifierNamesGenerator: "hexadecimal",
  numbersToExpressions: true,
  simplify: true,
  stringArray: true,
  stringArrayEncoding: ["base64"],
  stringArrayThreshold: 0.5,
  target: "node",
  transformObjectKeys: false,
};

const optsLow = {
  compact: true,
  controlFlowFlattening: false,
  identifierNamesGenerator: "hexadecimal",
  stringArray: true,
  stringArrayThreshold: 0.3,
  target: "node",
};

if (!fs.existsSync(distDir)) fs.mkdirSync(distDir, { recursive: true });
if (!fs.existsSync(path.join(distDir, "collectors"))) fs.mkdirSync(path.join(distDir, "collectors"), { recursive: true });

console.log("=== Code Obfuscation ===");

async function obfuscateFile(filePath, opts) {
  const code = fs.readFileSync(filePath, "utf-8");
  const name = path.basename(filePath);
  console.log("  " + name + " (" + code.length + " bytes)");
  try {
    const result = await JavaScriptObfuscator.obfuscate(code, opts);
    const out = result.getObfuscatedCode();
    console.log("    -> " + out.length + " bytes");
    return out;
  } catch (err) {
    console.log("    obfuscation failed, using original");
    return code;
  }
}

async function build() {
  for (const f of obfuscateFiles) {
    const srcPath = path.join(srcDir, f.name);
    const distPath = path.join(distDir, f.name);
    const result = await obfuscateFile(srcPath, optsHigh);
    fs.writeFileSync(distPath, result, "utf-8");
  }

  for (const name of copyFiles) {
    fs.copyFileSync(path.join(srcDir, name), path.join(distDir, name));
    console.log("  " + name + " (copied)");
  }

  for (const name of collectorFiles) {
    fs.copyFileSync(path.join(srcDir, "collectors", name), path.join(distDir, "collectors", name));
  }
  console.log("  collectors/ (5 files copied)");

  console.log("\n=== Obfuscation complete ===");
}

build().catch(err => { console.error("FAIL:", err.message); process.exit(1); });
