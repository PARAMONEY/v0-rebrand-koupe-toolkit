const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
    // Pipeline
    pipelineRun: (options) => ipcRenderer.invoke('pipeline-run', options),
    pipelineStop: () => ipcRenderer.invoke('pipeline-stop'),
    pipelineConnect: (url) => ipcRenderer.invoke('pipeline-connect', url),

    // Dumper
    dumperConnect: (serverUrl) => ipcRenderer.invoke('dumper-connect', serverUrl),
    dumperDump: (resourceName) => ipcRenderer.invoke('dumper-dump', resourceName),
    dumperDumpAll: () => ipcRenderer.invoke('dumper-dump-all'),
    dumperStop: () => ipcRenderer.invoke('dumper-stop'),

    // Decrypt
    decryptStart: (options) => ipcRenderer.invoke('decrypt-start', options),
    decryptStop: () => ipcRenderer.invoke('decrypt-stop'),

    // Fixer
    fixerScan: () => ipcRenderer.invoke('fixer-scan'),
    fixerRun: () => ipcRenderer.invoke('fixer-run'),

    // File dialogs and shell
    selectFolder: () => ipcRenderer.invoke('select-folder'),
    selectFile: (defaultPath) => ipcRenderer.invoke('select-file', defaultPath),
    openOutput: () => ipcRenderer.invoke('open-output'),
    openFolder: (folderPath) => ipcRenderer.invoke('open-folder', folderPath),
    openDiscord: () => ipcRenderer.send('open-discord'),

    // Info and file listing
    getInfo: () => ipcRenderer.invoke('get-info'),
    getFiles: (dirPath) => ipcRenderer.invoke('get-files', dirPath),

    // Event listeners
    onLog: (callback) => ipcRenderer.on('log', (event, data) => callback(data)),
    onDumpStats: (callback) => ipcRenderer.on('dump-stats', (event, stats) => callback(stats)),
    onResources: (callback) => ipcRenderer.on('resources', (event, resources) => callback(resources)),
    onDumpComplete: (callback) => ipcRenderer.on('dump-complete', (event, result) => callback(result)),
    onDecryptProgress: (callback) => ipcRenderer.on('decrypt-progress', (event, progress) => callback(progress)),
    onDecryptComplete: (callback) => ipcRenderer.on('decrypt-complete', (event, result) => callback(result)),
    onPipelineComplete: (callback) => ipcRenderer.on('pipeline-complete', (event, stats) => callback(stats)),
    onFixerProgress: (callback) => ipcRenderer.on('fixer-progress', (event, progress) => callback(progress)),
    onFixerStart: (callback) => ipcRenderer.on('fixer-start', (event, data) => callback(data))
});
