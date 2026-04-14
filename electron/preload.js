const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods to the renderer process
contextBridge.exposeInMainWorld('electronAPI', {
    // Pipeline (Smart Auto)
    pipelineStart: (options) => ipcRenderer.invoke('pipeline-start', options),
    pipelineStop: () => ipcRenderer.invoke('pipeline-stop'),

    // Dumper
    dumperConnect: (serverUrl) => ipcRenderer.invoke('dumper-connect', serverUrl),
    dumperDump: (resourceName) => ipcRenderer.invoke('dumper-dump', resourceName),
    dumperDumpAll: (resourceName) => ipcRenderer.invoke('dumper-dump-all', resourceName),
    dumperStopAll: () => ipcRenderer.invoke('dumper-stop-all'),
    dumperStop: () => ipcRenderer.invoke('dumper-stop'),

    // Decryptor
    decryptStart: (options) => ipcRenderer.invoke('decrypt-start', options),
    decryptStop: () => ipcRenderer.invoke('decrypt-stop'),

    // Fixer
    fixerScan: () => ipcRenderer.invoke('fixer-scan'),
    fixerRun: () => ipcRenderer.invoke('fixer-run'),

    // File dialogs
    selectFolder: () => ipcRenderer.invoke('select-folder'),
    selectFile: (defaultPath) => ipcRenderer.invoke('select-file', defaultPath),
    getFiles: (dirPath) => ipcRenderer.invoke('get-files', dirPath),

    // Shell commands
    openDumperFolder: () => ipcRenderer.invoke('open-dumper-folder'),
    openFolder: (folderPath) => ipcRenderer.invoke('open-folder', folderPath),
    openDiscord: () => ipcRenderer.send('open-discord'),

    // Paths
    getPaths: () => ipcRenderer.invoke('get-paths'),

    // Event listeners
    onLog: (callback) => {
        ipcRenderer.on('log', (event, data) => callback(data));
        return () => ipcRenderer.removeAllListeners('log');
    },
    onResources: (callback) => {
        ipcRenderer.on('resources', (event, data) => callback(data));
        return () => ipcRenderer.removeAllListeners('resources');
    },
    onPipelineComplete: (callback) => {
        ipcRenderer.on('pipeline-complete', (event, data) => callback(data));
        return () => ipcRenderer.removeAllListeners('pipeline-complete');
    },
    onPipelineStop: (callback) => {
        ipcRenderer.on('pipeline-stop', (event, data) => callback(data));
        return () => ipcRenderer.removeAllListeners('pipeline-stop');
    },
    onDumperComplete: (callback) => {
        ipcRenderer.on('dumper-complete', (event, data) => callback(data));
        return () => ipcRenderer.removeAllListeners('dumper-complete');
    },
    onDumperStop: (callback) => {
        ipcRenderer.on('dumper-stop', (event, data) => callback(data));
        return () => ipcRenderer.removeAllListeners('dumper-stop');
    },
    onDecryptComplete: (callback) => {
        ipcRenderer.on('decrypt-complete', (event, data) => callback(data));
        return () => ipcRenderer.removeAllListeners('decrypt-complete');
    },
    onFixerStart: (callback) => {
        ipcRenderer.on('fixer-start', (event, data) => callback(data));
        return () => ipcRenderer.removeAllListeners('fixer-start');
    },
    onFixerProgress: (callback) => {
        ipcRenderer.on('fixer-progress', (event, data) => callback(data));
        return () => ipcRenderer.removeAllListeners('fixer-progress');
    }
});
