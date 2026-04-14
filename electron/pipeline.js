const { EventEmitter } = require('events');
const { utilityProcess } = require('electron');
const fs = require('fs');
const path = require('path');

// Model file extensions to fix
const MODEL_EXTS = new Set(['.ydr', '.ydd', '.yft']);
const WATERMARK = '--! This file was processed by ThePlug Toolkit\n';
const NUM_WORKERS = 4;

class Pipeline extends EventEmitter {
    constructor(options) {
        super();
        this.outputDir = options.outputDir;
        this.completedDir = options.completedDir;
        this.tempDir = options.tempDir;
        this.grantsDir = options.grantsDir;
        this.dumperBinPath = options.dumperBinPath;
        this.decryptBinPath = options.decryptBinPath;
        this.fixerBinPath = options.fixerBinPath;
        this.ragePath = options.ragePath;
        this.toolsPath = options.toolsPath;
        this.workerPath = options.workerPath;
        this.fiveMPath = options.fiveMPath || null;
        this.logPath = options.logPath || null;
        this._stop = false;
    }

    _logFile(level, message) {
        if (!this.logPath) return;
        try {
            fs.appendFileSync(this.logPath, `[${new Date().toISOString()}] [${level}] ${message}\n`);
        } catch {}
    }

    log(stage, type, message) {
        this.emit('log', { stage, type, message, timestamp: new Date().toLocaleTimeString() });
        if (type === 'error' || type === 'warn') {
            this._logFile(type.toUpperCase(), `[${stage}] ${message}`);
        }
    }

    async start(options) {
        return this.run(options);
    }

    async run(options) {
        const { cfxLink, resourceNames, steps } = options;
        this._stop = false;
        const stats = {
            dumped: 0,
            decrypted: 0,
            fixed: 0,
            errors: 0,
            startTime: Date.now()
        };
        this.emit('pipeline-start', stats);

        const workDir = this.outputDir;

        // Archive previous output if it exists and is not empty
        try {
            if (fs.existsSync(workDir)) {
                const files = fs.readdirSync(workDir);
                if (files.length > 0 && this.completedDir) {
                    const now = new Date();
                    const timestamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}-${String(now.getMinutes()).padStart(2, '0')}`;
                    const archiveDir = path.join(this.completedDir, timestamp);
                    fs.mkdirSync(archiveDir, { recursive: true });
                    this._copyDirSync(workDir, archiveDir);
                    fs.rmSync(workDir, { recursive: true, force: true });
                    this.log('pipeline', 'info', `Archived previous run to Completed/${timestamp}`);
                }
            }
            fs.mkdirSync(workDir, { recursive: true });
        } catch (err) {
            this.log('pipeline', 'warn', `Could not archive previous output: ${err.message}`);
            try { fs.mkdirSync(workDir, { recursive: true }); } catch {}
        }

        // Dump stage
        if (steps.dump) {
            try {
                this.log('dump', 'info', 'Starting dump stage...');
                const dumpResult = await this._runDump(cfxLink, resourceNames, workDir);
                stats.dumped = dumpResult.files;
            } catch (err) {
                stats.errors++;
                this.log('dump', 'error', `Dump failed: ${err.message}`);
                this.log('dump', 'error', 'Dump stage aborted');
            }
            if (this._stop) {
                this._finish(stats);
                return;
            }
        }

        // Decrypt stage
        if (steps.decrypt) {
            try {
                this.log('decrypt', 'info', 'Starting decrypt stage...');
                const grantsFile = this._findGrantsFile();
                if (!grantsFile) {
                    this.log('decrypt', 'error', 'No grants token found — skipping decrypt. Dump a server first, or place a grants.txt in the Grants folder.');
                } else {
                    const decryptResult = await this._runDecrypt(workDir, grantsFile);
                    stats.decrypted = decryptResult.success;
                }
            } catch (err) {
                stats.errors++;
                this.log('decrypt', 'error', `Decrypt failed: ${err.message}`);
            }
            if (this._stop) {
                this._finish(stats);
                return;
            }
        }

        // Fix stage
        if (steps.fix) {
            try {
                this.log('fix', 'info', 'Starting vertex fix stage...');
                const fixResult = await this._runFix(workDir);
                stats.fixed = fixResult.fixed;
            } catch (err) {
                stats.errors++;
                this.log('fix', 'error', `Fix stage failed: ${err.message}`);
            }
        }

        this._finish(stats);
    }

    _finish(stats) {
        const elapsed = ((Date.now() - stats.startTime) / 1000).toFixed(1);
        this.log('pipeline', 'success',
            `Pipeline complete — ${stats.dumped} dumped, ${stats.decrypted} decrypted, ${stats.fixed} fixed (${elapsed}s)`
        );
        this.emit('pipeline-complete', { ...stats, elapsed });
    }

    async _runDump(serverUrl, resourceNames, outputDir) {
        const Dumper = require('./dumper');
        const dumper = new Dumper({
            maxWorkers: 12,
            outputDir: outputDir,
            tempDir: this.tempDir,
            resourcesDir: this.grantsDir,
            binPath: this.dumperBinPath
        });

        dumper.on('log', (logEntry) => this.log('dump', logEntry.type, logEntry.message));
        dumper.on('stats', (stats) => this.emit('dump-stats', stats));
        dumper.on('resources', (resources) => this.emit('resources', resources));

        await dumper.connect(serverUrl);
        await dumper.dumpResources(resourceNames);
        return { files: dumper.stats.filesProcessed };
    }

    _findGrantsFile() {
        if (!fs.existsSync(this.grantsDir)) return null;
        const files = fs.readdirSync(this.grantsDir).filter(f => f.endsWith('.txt'));
        if (files.length === 0) return null;
        const sorted = files.map(name => ({
            name,
            path: path.join(this.grantsDir, name),
            mtime: fs.statSync(path.join(this.grantsDir, name)).mtimeMs
        })).sort((a, b) => b.mtime - a.mtime);
        return sorted[0].path;
    }

    async _runDecrypt(workDir, grantsFilePath) {
        const FiveMDecryptor = require('./decryptor');
        const decryptor = new FiveMDecryptor();
        decryptor.configure({
            decryptBinPath: this.decryptBinPath,
            fiveMPath: this.fiveMPath,
            toolsPath: this.toolsPath
        });

        const fxapDirs = this._getDirectories(workDir).filter(dir =>
            fs.existsSync(path.join(dir, 'fxap.fxap'))
        );
        if (fxapDirs.length === 0) {
            this.log('decrypt', 'info', 'No FXAP-encrypted resources found — skipping decrypt');
            return { success: 0 };
        }
        this.log('decrypt', 'info', `Found ${fxapDirs.length} FXAP resource(s)`);

        const decryptInput = path.join(this.tempDir, 'decrypt_input');
        const decryptOutput = path.join(this.tempDir, 'decrypt_output');
        fs.mkdirSync(decryptInput, { recursive: true });
        fs.mkdirSync(decryptOutput, { recursive: true });

        for (const dir of fxapDirs) {
            const name = path.basename(dir);
            const dest = path.join(decryptInput, name);
            this._copyDirSync(dir, dest);
        }

        decryptor.on('progress', (progress) => {
            switch (progress.type) {
                case 'start':
                    this.log('decrypt', 'info', progress.message || 'Decrypt started');
                    break;
                case 'file_decrypted':
                    this.log('decrypt', 'success', `Decrypted: ${progress.resourceName}/${progress.file}`);
                    break;
                case 'file_failed':
                    this.log('decrypt', 'error', `Failed: ${progress.resourceName}/${progress.file} — ${progress.error || 'unknown error'}`);
                    break;
                case 'file_copied':
                    this.log('decrypt', 'info', `Copied: ${progress.resourceName}/${progress.file}`);
                    break;
                case 'resource_start':
                    this.log('decrypt', 'info', `"${progress.resourceName}" (${progress.fileCount} files, resource ID ${progress.resourceId})`);
                    break;
                case 'resource_complete':
                    this.log('decrypt', 'success', `"${progress.resourceName}" decrypt complete`);
                    break;
                case 'resource_error':
                    this.log('decrypt', 'error', `"${progress.resourceName}": ${progress.error || 'decrypt error'}`);
                    break;
                case 'calc_fallback':
                    this._logFile('WARN', `[decrypt] "${progress.resourceName}": Calculator.exe failed, using fallback key — ${progress.error}`);
                    this.log('decrypt', 'info', `"${progress.resourceName}": using fallback key`);
                    break;
                case 'id_updated':
                    this.log('decrypt', 'info', `"${progress.resourceName}" → new ID ${progress.newId}`);
                    break;
            }
        });

        try {
            await decryptor.startDecryption({
                inputDir: decryptInput,
                outputDir: decryptOutput,
                tempDir: path.join(this.tempDir, 'decrypt_temp'),
                keySource: grantsFilePath
            });
            const stats = decryptor.stats;
            this.log('decrypt', 'info',
                `Decrypt pass finished — ${stats.success} decrypted, ${stats.copied} copied as plain, ${stats.failed} failed (grants: ${path.basename(grantsFilePath)})`
            );
            if (stats.decrypted === 0 && stats.failed === 0 && fxapDirs.length > 0) {
                this.log('decrypt', 'warn',
                    'No files were decrypted. Check grants.txt matches this server dump, or re-connect and dump again before running Smart Auto.'
                );
            }
        } catch (err) {
            this.log('decrypt', 'error', `Decrypt run failed: ${err.message}`);
        }

        // Copy decrypted results back to workDir
        for (const decryptedDir of this._getDirectories(decryptOutput)) {
            const relPath = path.basename(decryptedDir);
            const target = path.join(workDir, relPath);
            this._copyDirSync(decryptedDir, target);
        }

        // Cleanup temp directories
        try { fs.rmSync(decryptInput, { recursive: true, force: true }); } catch {}
        try { fs.rmSync(decryptOutput, { recursive: true, force: true }); } catch {}

        // Remove leftover .fxap files from output
        let fxapRemoved = 0;
        this._walkDir(workDir, (filePath) => {
            if (path.basename(filePath) === 'fxap.fxap') {
                try { fs.unlinkSync(filePath); fxapRemoved++; } catch {}
            }
        });
        if (fxapRemoved > 0) {
            this.log('decrypt', 'info', `Cleaned up ${fxapRemoved} .fxap files from output`);
        }

        return { success: decryptor.stats.success };
    }

    async _runFix(workDir) {
        const modelFiles = [];
        this._walkDir(workDir, (filePath) => {
            const ext = path.extname(filePath).toLowerCase();
            if (MODEL_EXTS.has(ext)) {
                modelFiles.push(filePath);
            }
        });

        if (modelFiles.length === 0) {
            this.log('fix', 'info', 'No model files (.ydr/.ydd/.yft) found — skipping fix');
            return { fixed: 0 };
        }
        this.log('fix', 'info', `Found ${modelFiles.length} model file(s) to fix`);

        // Watermark manifest files
        this._watermarkManifests(workDir);

        const fixTasks = modelFiles.map(f => ({ input: f, output: f }));
        const adhesivePath = path.join(this.fixerBinPath, 'adhesive.dll');
        const batchSize = Math.ceil(fixTasks.length / NUM_WORKERS);
        const workers = [];

        for (let i = 0; i < NUM_WORKERS; i++) {
            const batch = fixTasks.slice(i * batchSize, (i + 1) * batchSize);
            if (batch.length === 0) continue;

            let worker;
            try {
                worker = utilityProcess.fork(this.workerPath, [], { serviceName: `fix-worker-${i}` });
            } catch (err) {
                this.log('fix', 'error', `Worker ${i} spawn failed: ${err.message}`);
                workers.push(Promise.resolve({ fixed: 0 }));
                continue;
            }

            const timeout = setTimeout(() => {
                this.log('fix', 'warn', `Worker ${i} timed out after 5 minutes`);
                try { worker.kill(); } catch {}
            }, 5 * 60 * 1000);

            workers.push(new Promise((resolve) => {
                let resolved = false;
                const onExit = (result) => {
                    if (!resolved) {
                        resolved = true;
                        clearTimeout(timeout);
                        resolve(result);
                    }
                };
                worker.on('message', (msg) => {
                    if (msg.log) {
                        const level = msg.log.includes('✓') ? 'success' : (msg.log.includes('✗') ? 'error' : 'info');
                        this.log('fix', level, msg.log);
                    }
                    if (msg.done) onExit(msg);
                });
                worker.on('exit', () => onExit({ fixed: 0, processed: 0 }));
                worker.postMessage({
                    files: batch,
                    workerId: i,
                    adhesivePath: adhesivePath,
                    ragePath: this.ragePath,
                    binPath: this.fixerBinPath
                });
            }));
        }

        const results = await Promise.all(workers);
        const totalFixed = results.reduce((sum, r) => sum + (r.fixed || 0), 0);
        this.log('fix', 'success', `Fix stage complete — ${totalFixed} files fixed, ${modelFiles.length} total models`);
        return { fixed: totalFixed };
    }

    _watermarkManifests(rootDir) {
        this._walkDir(rootDir, (filePath) => {
            const basename = path.basename(filePath).toLowerCase();
            if (basename === 'fxmanifest.lua' || basename === '__resource.lua') {
                try {
                    let content = fs.readFileSync(filePath, 'utf8');
                    if (!content.startsWith(WATERMARK)) {
                        fs.writeFileSync(filePath, WATERMARK + content, 'utf8');
                    }
                } catch (err) {}
            }
        });
    }

    _walkDir(dir, callback) {
        let entries;
        try {
            entries = fs.readdirSync(dir, { withFileTypes: true });
        } catch {
            return;
        }
        for (const entry of entries) {
            const fullPath = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                this._walkDir(fullPath, callback);
            } else {
                callback(fullPath);
            }
        }
    }

    _getDirectories(dir) {
        try {
            return fs.readdirSync(dir, { withFileTypes: true })
                .filter(e => e.isDirectory())
                .map(e => path.join(dir, e.name));
        } catch {
            return [];
        }
    }

    _copyDirSync(src, dest) {
        fs.mkdirSync(dest, { recursive: true });
        const entries = fs.readdirSync(src, { withFileTypes: true });
        for (const entry of entries) {
            const srcPath = path.join(src, entry.name);
            const destPath = path.join(dest, entry.name);
            if (entry.isDirectory()) {
                this._copyDirSync(srcPath, destPath);
            } else {
                fs.copyFileSync(srcPath, destPath);
            }
        }
    }

    stop() {
        this._stop = true;
        this.emit('pipeline-stop', { reason: 'user' });
    }
}

module.exports = Pipeline;
