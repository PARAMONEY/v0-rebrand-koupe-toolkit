const { app, BrowserWindow, ipcMain, dialog, shell, Menu, utilityProcess } = require('electron');
const path = require('path');
const fs = require('fs');

// Directory constants
const APP_DIR = __dirname;
const EXE_DIR = process.env.PORTABLE_EXECUTABLE_DIR || path.dirname(process.execPath);
const DATA_DIR = path.join(EXE_DIR, 'Data');
const GRANTS_DIR = path.join(DATA_DIR, 'Grants');
const DUMPER_OUTPUT = path.join(DATA_DIR, 'Dumper_Output');
const DECRYPT_INPUT = path.join(DATA_DIR, 'Decrypt_Input');
const DECRYPT_OUTPUT = path.join(DATA_DIR, 'Decrypt_Output');
const FIXER_INPUT = path.join(DATA_DIR, 'Fixer_Input');
const FIXER_OUTPUT = path.join(DATA_DIR, 'Fixer_Output');
const SMART_OUTPUT = path.join(DATA_DIR, 'SmartAuto_Output');
const COMPLETED_DIR = path.join(DATA_DIR, 'Completed');
const TEMP_DIR = path.join(DATA_DIR, 'temp');
const ALL_DIRS = [GRANTS_DIR, DUMPER_OUTPUT, DECRYPT_INPUT, DECRYPT_OUTPUT, FIXER_INPUT, FIXER_OUTPUT, SMART_OUTPUT, COMPLETED_DIR, TEMP_DIR];

// Helper to check if running from an asar archive
function isUnpacked(filePath) {
    return filePath.replace('app.asar', 'app.asar.unpacked');
}

// Binary paths (unpacked if necessary)
const DUMPER_BIN = isUnpacked(path.join(APP_DIR, 'DumperBin'));
const DECRYPT_BIN = isUnpacked(path.join(APP_DIR, 'DecryptBin'));
const FIXER_BIN = isUnpacked(path.join(APP_DIR, 'FixerBin'));
const RAGE_PATH = isUnpacked(path.join(APP_DIR, 'Rage'));
const TOOLS_PATH = isUnpacked(path.join(APP_DIR, 'Tools'));
const WORKER_PATH = path.join(APP_DIR, 'worker.js');
const DECRYPT_WORKER_PATH = path.join(APP_DIR, 'decryptWorker.js');

// FiveM decryptor module
const FiveMDecryptor = require('./decryptor');
const FIVEM_PATH = FiveMDecryptor.findDefaultFiveMPath() || '';

// Global state
let mainWindow = null;
let activeDumper = null;
let activePipeline = null;
let activeDecryptor = null;

// Logging
const LOG_PATH = path.join(DATA_DIR, 'error.log');
function logToFile(level, message) {
    try {
        const timestamp = new Date().toISOString();
        const logLine = `[${timestamp}] [${level}] ${message}\n`;
        fs.appendFileSync(LOG_PATH, logLine);
    } catch (err) { /* ignore */ }
}

// Global error handlers
process.on('uncaughtException', (err) => {
    console.error('Uncaught:', err);
    logToFile('FATAL', err.stack || err.message);
});
process.on('unhandledRejection', (reason) => {
    console.error('Unhandled rejection:', reason);
    logToFile('FATAL', reason?.stack || reason?.message || String(reason));
});

// Helper to send messages to the renderer process
function send(channel, data) {
    if (mainWindow) mainWindow.webContents.send(channel, data);
}

// Setup all IPC handlers
function setupIPC() {
    // ---------- Pipeline (Smart Auto) ----------
    ipcMain.handle('pipeline-start', async (event, options) => {
        const Pipeline = require('./pipeline');
        activePipeline = new Pipeline({
            outputDir: SMART_OUTPUT,
            completedDir: COMPLETED_DIR,
            tempDir: TEMP_DIR,
            grantsDir: GRANTS_DIR,
            dumperBinPath: DUMPER_BIN,
            decryptBinPath: DECRYPT_BIN,
            fixerBinPath: FIXER_BIN,
            ragePath: RAGE_PATH,
            toolsPath: TOOLS_PATH,
            workerPath: WORKER_PATH,
            fiveMPath: FIVEM_PATH,
            logPath: LOG_PATH
        });

        activePipeline.on('log', (logEntry) => {
            send('log', logEntry);
            if (logEntry.type === 'error') {
                logToFile('PIPELINE', `[${logEntry.stage || '?'}] ${logEntry.message}`);
            }
        });
        activePipeline.on('pipeline-complete', (result) => send('pipeline-complete', result));
        activePipeline.on('resources', (resources) => send('resources', resources));
        activePipeline.on('pipeline-stop', (data) => {
            send('pipeline-stop', data);
            activePipeline = null;
        });

        try {
            await activePipeline.start(options);
            return { success: true };
        } catch (err) {
            logToFile('pipeline', err.message || err);
            return { success: false, error: err.message };
        }
    });

    ipcMain.handle('pipeline-stop', () => {
        if (activePipeline) activePipeline.stop();
    });

    // ---------- Dumper (connect & dump) ----------
    ipcMain.handle('dumper-connect', async (event, serverUrl) => {
        const Dumper = require('./dumper');
        activeDumper = new Dumper({
            maxWorkers: 12,
            outputDir: SMART_OUTPUT,
            tempDir: TEMP_DIR,
            resourcesDir: GRANTS_DIR,
            binPath: DUMPER_BIN
        });

        activeDumper.on('log', (logData) => send('log', { stage: 'dumper', ...logData }));
        activeDumper.on('resources', (resources) => send('resources', resources));
        activeDumper.on('dumper-complete', (data) => send('dumper-complete', data));
        activeDumper.on('dumper-stop', (data) => send('dumper-stop', data));

        try {
            await activeDumper.resolveServer(serverUrl);
            const config = await activeDumper.getConfiguration();
            return { success: true, resources: config };
        } catch (err) {
            send('log', {
                stage: 'dumper',
                type: 'error',
                message: err.message,
                timestamp: new Date().toLocaleTimeString()
            });
            return { success: false, error: err.message };
        }
    });

    ipcMain.handle('dumper-dump', async (event, resourceName) => {
        const Dumper = require('./dumper');
        activeDumper = new Dumper({
            maxWorkers: 12,
            outputDir: DUMPER_OUTPUT,
            tempDir: TEMP_DIR,
            resourcesDir: GRANTS_DIR,
            binPath: DUMPER_BIN
        });

        activeDumper.on('log', (logData) => {
            send('log', { stage: 'dump', ...logData });
            if (logData.type === 'error') logToFile('DUMPER', logData.message);
        });
        activeDumper.on('resources', (res) => send('resources', res));
        activeDumper.on('dumper-complete', (data) => send('dumper-complete', data));
        activeDumper.on('dumper-stop', (data) => send('dumper-stop', data));

        try {
            const result = await activeDumper.dumpResource(resourceName);
            return { success: true, resources: result };
        } catch (err) {
            send('log', {
                stage: 'dumper',
                type: 'error',
                message: err.message,
                timestamp: new Date().toLocaleTimeString()
            });
            return { success: false, error: err.message };
        }
    });

    ipcMain.handle('dumper-dump-all', async (event, resourceName) => {
        if (!activeDumper) return { success: false, error: 'Not connected' };
        try {
            await activeDumper.dumpAll(resourceName);
            return { success: true };
        } catch (err) {
            return { success: false, error: err.message };
        }
    });

    ipcMain.handle('dumper-stop-all', async () => {
        if (!activeDumper) return { success: false, error: 'Not connected' };
        try {
            await activeDumper.stopAll(null);
            return { success: true };
        } catch (err) {
            return { success: false, error: err.message };
        }
    });

    ipcMain.handle('dumper-stop', () => {
        if (activeDumper) activeDumper.stop();
    });

    // ---------- Decrypt worker (utility process) ----------
    let decryptWorker = null;

    ipcMain.handle('decrypt-start', async (event, options) => {
        return new Promise((resolve) => {
            try {
                decryptWorker = utilityProcess.fork(DECRYPT_WORKER_PATH, [], {
                    serviceName: 'decrypt-worker',
                    stdio: ['ignore', 'pipe', 'pipe']
                });
            } catch (err) {
                return resolve({ success: false, error: `Failed to start decrypt worker: ${err.message}` });
            }

            let resolved = false;
            let stderrLines = [];

            function finalize(result) {
                if (!resolved) {
                    resolved = true;
                    decryptWorker = null;
                    resolve(result);
                }
            }

            // Capture stderr
            if (decryptWorker.stderr) {
                decryptWorker.stderr.on('data', (chunk) => {
                    const line = chunk.toString().trim();
                    if (line) {
                        stderrLines.push(line);
                        logToFile('decrypt-worker', line);
                    }
                });
            }

            // Capture stdout (logs from worker)
            if (decryptWorker.stdout) {
                decryptWorker.stdout.on('data', (chunk) => {
                    const line = chunk.toString().trim();
                    if (line) logToFile('decrypt-worker', line);
                });
            }

            // Messages from worker
            decryptWorker.on('message', (msg) => {
                if (msg.type === 'progress') {
                    send('log', msg.data);
                } else if (msg.type === 'decrypt-complete') {
                    send('decrypt-complete', msg.data);
                } else if (msg.type === 'error') {
                    logToFile('decrypt-worker', msg.message);
                    send('log', { type: 'error', resourceName: 'Worker', error: msg.message });
                } else if (msg.type === 'done') {
                    finalize({ success: true });
                }
            });

            // Worker exit
            decryptWorker.on('exit', (code) => {
                if (!resolved) {
                    const output = stderrLines.length > 0 ? stderrLines.join('\n') : 'no output captured';
                    logToFile('decrypt-worker', `Worker exited with code ${code} — stderr:\n${output}`);
                    send('log', {
                        type: 'resource_error',
                        resourceName: 'Worker',
                        error: `Worker crashed (code ${code}): ${output}`
                    });
                }
                finalize({ success: code === 0 });
            });

            // Start the worker
            decryptWorker.postMessage({
                inputDir: options.inputDir || DECRYPT_INPUT,
                outputDir: options.outputDir || DECRYPT_OUTPUT,
                tempDir: path.join(TEMP_DIR, 'decrypt_temp'),
                keySource: options.keySource,
                decryptBinPath: DECRYPT_BIN,
                fiveMPath: FIVEM_PATH,
                toolsPath: TOOLS_PATH
            });
        });
    });

    ipcMain.handle('decrypt-stop', () => {
        if (decryptWorker) {
            try { decryptWorker.kill(); } catch {}
            decryptWorker = null;
        }
    });

    // ---------- Fixer ----------
    ipcMain.handle('fixer-scan', () => {
        return scanFixerInput(FIXER_INPUT);
    });

    ipcMain.handle('fixer-run', async () => {
        return await runFixer(FIXER_INPUT, FIXER_OUTPUT);
    });

    // ---------- File dialogs ----------
    ipcMain.handle('select-folder', async () => {
        const result = await dialog.showOpenDialog(mainWindow, {
            properties: ['openDirectory']
        });
        return result.filePaths[0];
    });

    ipcMain.handle('select-file', async (event, defaultPath) => {
        const options = {
            properties: ['openFile'],
            filters: [
                { name: 'Text/Key Files', extensions: ['txt'] },
                { name: 'All', extensions: ['*'] }
            ]
        };
        if (defaultPath && fs.existsSync(defaultPath)) {
            options.defaultPath = defaultPath;
        }
        const result = await dialog.showOpenDialog(mainWindow, options);
        return result.filePaths[0];
    });

    ipcMain.handle('get-files', async (event, dirPath) => {
        try {
            const entries = fs.readdirSync(dirPath, { withFileTypes: true });
            return entries.map(entry => ({
                name: entry.name,
                type: entry.isDirectory() ? 'directory' : 'file'
            }));
        } catch {
            return [];
        }
    });

    // ---------- Shell commands ----------
    ipcMain.handle('open-dumper-folder', () => shell.openPath(DUMPER_OUTPUT));
    ipcMain.handle('open-folder', (event, folderPath) => shell.openPath(folderPath));
    ipcMain.on('open-discord', () => shell.openExternal('https://discord.gg/theplug').catch(() => {}));

    // ---------- Paths info ----------
    ipcMain.handle('get-paths', () => ({
        grantsDir: GRANTS_DIR,
        dumperOutputDir: DUMPER_OUTPUT,
        decryptInputDir: DECRYPT_INPUT,
        decryptOutputDir: DECRYPT_OUTPUT,
        fixerInputDir: FIXER_INPUT,
        fixerOutputDir: FIXER_OUTPUT,
        smartOutputDir: SMART_OUTPUT,
        completedDir: COMPLETED_DIR,
        tempDir: TEMP_DIR,
        hasFiveM: !!FIVEM_PATH,
        fiveMPath: FIVEM_PATH
    }));
}

// Fixer helpers
const MODEL_EXTS = new Set(['.ydr', '.ydd', '.yft']);
const WATERMARK = '--! This file was processed by ThePlug Toolkit\n';

function scanFixerInput(inputDir) {
    let modelCount = 0, extraCount = 0;
    const resources = [];

    try {
        for (const item of fs.readdirSync(inputDir)) {
            const fullPath = path.join(inputDir, item);
            if (fs.statSync(fullPath).isDirectory()) {
                const counts = countModels(fullPath);
                resources.push({ name: item, modelCount: counts.model, extraCount: counts.extra });
                modelCount += counts.model;
                extraCount += counts.extra;
            }
        }
    } catch (err) {}

    return { resources, modelCount, extraCount };
}

function countModels(dir) {
    let models = 0, extras = 0;
    function walk(currentDir) {
        try {
            for (const entry of fs.readdirSync(currentDir)) {
                const full = path.join(currentDir, entry);
                if (fs.statSync(full).isDirectory()) {
                    walk(full);
                } else {
                    const ext = path.extname(entry).toLowerCase();
                    if (MODEL_EXTS.has(ext)) models++;
                    else extras++;
                }
            }
        } catch (err) {}
    }
    walk(dir);
    return { model: models, extra: extras };
}

async function runFixer(inputDir, outputDir) {
    const modelFiles = [];
    const extraFiles = [];

    // Collect files
    function collectFiles(dir) {
        try {
            for (const entry of fs.readdirSync(dir)) {
                const fullPath = path.join(dir, entry);
                const relative = path.relative(inputDir, fullPath);
                if (fs.statSync(fullPath).isDirectory()) {
                    collectFiles(fullPath);
                } else {
                    const outPath = path.join(outputDir, relative);
                    const ext = path.extname(entry).toLowerCase();
                    if (MODEL_EXTS.has(ext)) {
                        modelFiles.push({ input: fullPath, output: outPath });
                    } else {
                        extraFiles.push({ input: fullPath, output: outPath });
                    }
                }
            }
        } catch (err) {}
    }
    collectFiles(inputDir);

    // Copy extra files (with watermark for .lua)
    for (const file of extraFiles) {
        try {
            fs.mkdirSync(path.dirname(file.output), { recursive: true });
            const ext = path.extname(file.input).toLowerCase();
            if (ext === '.lua' || path.basename(file.input) === '__resource.lua') {
                const content = fs.readFileSync(file.input, 'utf8');
                fs.writeFileSync(file.output, WATERMARK + content, 'utf8');
            } else {
                fs.copyFileSync(file.input, file.output);
            }
        } catch (err) {}
    }

    if (!modelFiles.length) {
        return {
            fixed: 0,
            processed: 0,
            copied: extraFiles.length,
            elapsed: '0.00',
            modelCount: 0,
            extraCount: extraFiles.length
        };
    }

    send('fixer-start', { modelCount: modelFiles.length, extraCount: extraFiles.length });

    const startTime = Date.now();
    const adhesivePath = path.join(FIXER_BIN, 'adhesive.dll');
    const batchSize = Math.ceil(modelFiles.length / 4);
    const workers = [];

    for (let i = 0; i < 4; i++) {
        const batch = modelFiles.slice(i * batchSize, (i + 1) * batchSize);
        if (!batch.length) continue;

        let worker;
        try {
            worker = utilityProcess.fork(WORKER_PATH, [], { serviceName: `fixer-worker-${i}` });
        } catch {
            workers.push(Promise.resolve({ fixed: 0 }));
            continue;
        }

        const timeout = setTimeout(() => {
            try { worker.kill(); } catch {}
        }, 5 * 60 * 1000);

        workers.push(new Promise((resolve) => {
            let resolved = false;
            const onExit = () => {
                if (!resolved) {
                    resolved = true;
                    clearTimeout(timeout);
                    resolve({ fixed: 0, processed: 0 });
                }
            };
            worker.on('message', (msg) => {
                if (msg.log) {
                    const level = msg.log.includes('✓') ? 'info' : (msg.log.includes('✗') ? 'error' : 'log');
                    send('log', { stage: 'fixer', type: level, message: msg.log, timestamp: new Date().toLocaleTimeString() });
                }
                if (msg.progress) {
                    send('fixer-progress', { workerId: i, current: msg.progress.current, total: msg.progress.total });
                }
                if (msg.done) {
                    if (!resolved) {
                        resolved = true;
                        clearTimeout(timeout);
                        resolve(msg);
                    }
                }
            });
            worker.on('exit', onExit);
            worker.postMessage({ files: batch, workerId: i, adhesivePath, ragePath: RAGE_PATH, binPath: FIXER_BIN });
        }));
    }

    const results = await Promise.all(workers);
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

    return {
        fixed: results.reduce((sum, r) => sum + (r.fixed || 0), 0),
        processed: results.reduce((sum, r) => sum + (r.processed || 0), 0),
        copied: extraFiles.length,
        elapsed: elapsed,
        modelCount: modelFiles.length,
        extraCount: extraFiles.length
    };
}

// Create the main Electron window
function createWindow() {
    Menu.setApplicationMenu(null);
    mainWindow = new BrowserWindow({
        width: 1400,
        height: 860,
        minWidth: 1100,
        minHeight: 700,
        backgroundColor: '#050508',
        icon: path.join(APP_DIR, 'icon.ico'),
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(APP_DIR, 'preload.js')
        },
        show: false
    });

    if (app.isPackaged) {
        mainWindow.webContents.on('devtools-opened', () => {
            mainWindow.webContents.closeDevTools();
        });
    }

    mainWindow.loadFile(path.join(APP_DIR, 'renderer', 'index.html'));
    mainWindow.once('ready-to-show', () => mainWindow.show());
    mainWindow.on('closed', () => { mainWindow = null; });
}

// App lifecycle - NO HWID CHECK
app.whenReady().then(async () => {
    // Create required directories
    ALL_DIRS.forEach(dir => fs.mkdirSync(dir, { recursive: true }));
    logToFile('INFO', '=== ThePlug Toolkit started ===');
    logToFile('INFO', `EXE_DIR: ${EXE_DIR}`);
    logToFile('INFO', `FiveM path: ${FIVEM_PATH || 'NOT FOUND'}`);

    setupIPC();
    createWindow();
});

app.on('window-all-closed', () => app.quit());
