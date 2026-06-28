const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("api", {
  // License
  getMachineCode: function() { return ipcRenderer.invoke("license:getMachineCode"); },
  checkAccess: function() { return ipcRenderer.invoke("license:checkAccess"); },
  getTrialInfo: function() { return ipcRenderer.invoke("license:getTrialInfo"); },
  activate: function(key) { return ipcRenderer.invoke("license:activate", key); },
  saveLicense: function(key, info) { return ipcRenderer.invoke("license:save", key, info); },
  recordTrialRun: function() { return ipcRenderer.invoke("license:recordTrialRun"); },
  
  // Window
  minimize: function() { ipcRenderer.invoke("window:minimize"); },
  maximize: function() { ipcRenderer.invoke("window:maximize"); },
  close: function() { ipcRenderer.invoke("window:close"); },
  
  // Dialogs
  openFile: function() { return ipcRenderer.invoke("dialog:openFile"); },
  selectDirectory: function() { return ipcRenderer.invoke("dialog:selectDirectory"); },
  openFolder: function(dir) { return ipcRenderer.invoke("shell:openFolder", dir); },
  
  // Collection
  startCollection: function(config) { return ipcRenderer.invoke("collection:start", config); },
  getCollectionStatus: function() { return ipcRenderer.invoke("collection:status"); },
  getConfig: function() { return ipcRenderer.invoke("collection:config"); },
  saveConfig: function(cfg) { return ipcRenderer.invoke("collection:saveConfig", cfg); },
  onProgress: function(cb) { ipcRenderer.on("collection:progress", function(e, msg) { cb(msg);   
  // Update
  checkUpdate: function(manual) { return ipcRenderer.invoke("update:check", manual); },
  downloadUpdate: function() { return ipcRenderer.invoke("update:download"); },
  installUpdate: function() { return ipcRenderer.invoke("update:install"); },
  getAppVersion: function() { return ipcRenderer.invoke("update:getVersion"); },
  setUpdateUrl: function(url) { return ipcRenderer.invoke("update:setUrl", url); },
  getUpdateUrl: function() { return ipcRenderer.invoke("update:getUrl"); },
  onUpdateProgress: function(cb) { ipcRenderer.on("update:progress", function(e, data) { cb(data); }); },
  onUpdateDownloaded: function(cb) { ipcRenderer.on("update:downloaded", function(e, data) { cb(data); }); },
  onUpdateError: function(cb) { ipcRenderer.on("update:error", function(e, data) { cb(data); }); }
}); }
  
  // Update
  checkUpdate: function(manual) { return ipcRenderer.invoke("update:check", manual); },
  downloadUpdate: function() { return ipcRenderer.invoke("update:download"); },
  installUpdate: function() { return ipcRenderer.invoke("update:install"); },
  getAppVersion: function() { return ipcRenderer.invoke("update:getVersion"); },
  setUpdateUrl: function(url) { return ipcRenderer.invoke("update:setUrl", url); },
  getUpdateUrl: function() { return ipcRenderer.invoke("update:getUrl"); },
  onUpdateProgress: function(cb) { ipcRenderer.on("update:progress", function(e, data) { cb(data); }); },
  onUpdateDownloaded: function(cb) { ipcRenderer.on("update:downloaded", function(e, data) { cb(data); }); },
  onUpdateError: function(cb) { ipcRenderer.on("update:error", function(e, data) { cb(data); }); }
});
