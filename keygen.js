// ========================================
// ????????? - ???????
// ??: node keygen.js
// ========================================

var readline = require("readline");
var lic = require("./src/license");

var rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

console.log("");
console.log("========================================");
console.log("  ????????? - ??????");
console.log("========================================");
console.log("");

function ask(question) {
  return new Promise(function(resolve) {
    rl.question(question, function(ans) { resolve(ans.trim()); });
  });
}

async function main() {
  var machineCode = await ask("????????: ");
  if (!machineCode || machineCode.length < 10) {
    console.log("\n? ???????????");
    rl.close(); return;
  }
  
  console.log("");
  console.log("????:");
  console.log("  1) 1??");
  console.log("  2) 3??");
  console.log("  3) 6??");
  console.log("  4) 12??");
  console.log("  5) ?????");
  console.log("");
  var choice = await ask("????? (1-5): ");

  var key, desc;
  switch (choice) {
    case "1": key = lic.generate1Month(machineCode); desc = "1??"; break;
    case "2": key = lic.generate3Month(machineCode); desc = "3??"; break;
    case "3": key = lic.generate6Month(machineCode); desc = "6??"; break;
    case "4": key = lic.generate12Month(machineCode); desc = "12??"; break;
    case "5":
      var days = await ask("?????: ");
      days = parseInt(days);
      if (!days || days < 1 || days > 3650) {
        console.log("\n? ?????1-3650?");
        rl.close(); return;
      }
      key = lic.generateLicenseKey(machineCode, days);
      desc = days + "?";
      break;
    default:
      console.log("\n? ????");
      rl.close(); return;
  }

  // ????????
  var valid = lic.validateLicenseKey(key);
  console.log("");
  console.log("========================================");
  console.log("  ? ??????");
  console.log("========================================");
  console.log("");
  console.log("  ???: " + machineCode);
  console.log("  ???: " + desc);
  console.log("  ???: " + valid.expireDate);
  console.log("");
  console.log("  ?? ???:");
  console.log("  " + key);
  console.log("");
  console.log("========================================");
  console.log("  ????????????");
  console.log("========================================");
  console.log("");

  rl.close();
}

main().catch(function(e) {
  console.error("Error:", e.message);
  rl.close();
});