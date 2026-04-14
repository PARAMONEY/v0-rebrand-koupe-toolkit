const fs = require('fs');
const path = require('path');
const { exec, execSync } = require('child_process');
const axios = require('axios');
const chacha20 = require('chacha20');
const crypto = require('crypto');
const EventEmitter = require('events');

class FiveMDecryptor extends EventEmitter {
    constructor() {
        super();
        this.HeaderToVerify = Buffer.from([0xb3, 0xcb, 0x2e, 0x04, 0x87, 0x94, 0xd6, 0x73, 0x08, 0x23, 0xc4, 0x93, 0x7a, 0xbd, 0x18, 0xad, 0x6b, 0xe6, 0xdc, 0xb3, 0x91, 0x43, 0x0d, 0x28, 0xf9, 0x40, 0x9d, 0x48, 0x37, 0xb9, 0x38, 0xfb]);
        this.AesKey = Buffer.from([0x46, 0x58, 0x41, 0x50]);
        this.DefaultKey = Buffer.from([0x7a, 0xba, 0x8d, 0x53, 0x25, 0x5b, 0x0e, 0xfd, 0x16, 0xbd, 0x35, 0x22, 0xa0, 0xb9, 0x26, 0xa5, 0x61, 0x83, 0x2e, 0xec, 0xa2, 0x4b, 0xfd, 0x56, 0x9e, 0xc0, 0x1d, 0x8f, 0x38, 0x40, 0x54, 0x6d]);
        this.KeymasterUrl = 'https://keymaster.fivem.net/v1/grants/';
        this.inputDir = '';
        this.outputDir = '';
        this.tempDir = '';
        this.calculatorPath = '';
        this.fiveMPath = '';
        this.toolsPath = '';
        this.stopRequested = false;
        this.stats = {
            total: 0,
            processed: 0,
            success: 0,
            failed: 0,
            copied: 0
        };
    }

    configure(config) {
        if (config.decryptBinPath) {
            this.calculatorPath = path.join(config.decryptBinPath, 'Calculator.exe');
            const defaultFiveMPath = path.join(config.decryptBinPath, 'FiveM.app');
            if (fs.existsSync(defaultFiveMPath))
                this.fiveMPath = defaultFiveMPath;
        }
        if (!this.fiveMPath && config.fiveMPath)
            this.fiveMPath = config.fiveMPath;
        if (config.toolsPath)
            this.toolsPath = config.toolsPath;
    }

    static findDefaultFiveMPath() {
        const localAppData = process.env.LOCALAPPDATA || '';
        const candidates = [
            path.join(localAppData, 'FiveM.app', 'FiveM.app'),
            path.join(localAppData, 'FiveM.app')
        ];
        for (const p of candidates) {
            if (fs.existsSync(p))
                return p;
        }
        return null;
    }

    setupDirs(options) {
        this.inputDir = options.inputDir;
        this.outputDir = options.outputDir;
        this.tempDir = options.tempDir || path.join(path.dirname(this.inputDir), 'TempCompiled');
        if (!this.calculatorPath)
            this.calculatorPath = path.join(this.fiveMPath, 'Calculator.exe');
        if (!this.fiveMPath)
            this.fiveMPath = FiveMDecryptor.findDefaultFiveMPath() || '';
        if (!this.toolsPath)
            this.toolsPath = path.join(process.cwd(), 'tools');

        [this.inputDir, this.outputDir, this.tempDir].forEach(dir => {
            if (!fs.existsSync(dir))
                fs.mkdirSync(dir, { recursive: true });
        });
    }

    readFile(filePath) {
        return fs.readFileSync(filePath);
    }

    scanForId(buffer) {
        // ID is at offset 0x4a, length 4, hex encoded
        return parseInt(buffer.slice(0x4a, 0x4e).toString('hex'), 16);
    }

    verifyEncrypted(filePath) {
        const data = this.readFile(filePath);
        return data.slice(0, 4).equals(this.HeaderToVerify);
    }

    decryptFXAP(filePath, key) {
        const data = this.readFile(filePath);
        if (!data.slice(0, 4).equals(this.HeaderToVerify))
            return null;
        const nonce = data.slice(0x4a, 0x56);
        const ciphertext = data.slice(0x56);
        return chacha20.decrypt(key, nonce, ciphertext);
    }

    decryptChunk(encryptedData, key) {
        if (!encryptedData || encryptedData.length < 6)
            return null;
        try {
            const chunkSize = encryptedData.readUInt16LE(4);
            const offset = 6 + chunkSize;
            if (encryptedData.length < offset + 12)
                return null;
            const nonce = encryptedData.slice(offset, offset + 12);
            const ciphertext = encryptedData.slice(offset + 12);
            return chacha20.decrypt(key, nonce, ciphertext);
        } catch {
            return null;
        }
    }

    calculateClientKey(encryptedKey, resourceId) {
        if (encryptedKey.length === 0x30) {
            // Use external Calculator.exe
            const hexKey = encryptedKey.toString('hex');
            const result = execSync(
                `"${this.calculatorPath}" "${this.fiveMPath}" ${resourceId} ${hexKey}`,
                { windowsHide: true, encoding: 'utf8' }
            ).trim();
            return Buffer.from(result, 'hex');
        } else {
            // AES decryption fallback
            const iv = encryptedKey.slice(0, 16);
            const data = encryptedKey.slice(16);
            const decipher = crypto.createDecipheriv('aes-256-cbc', this.AesKey, iv);
            let decrypted = decipher.update(data);
            decrypted = Buffer.concat([decrypted, decipher.final()]);
            return decrypted;
        }
    }

    validateDecryption(decryptedData) {
        if (!decryptedData || decryptedData.length < 4)
            return false;
        const headerHex = decryptedData.slice(0, 4).toString('hex');
        if (headerHex.startsWith('1b4c7561'))   // Lua binary chunk
            return true;
        if (headerHex === '52534337' || headerHex === '52534338') // RSC7 / RSC8
            return true;
        return false;
    }

    async processLuaFile(content, outPath, resourceName, fileName) {
        const tempLuaPath = path.join(this.tempDir, `${resourceName}/${fileName}.lua`);
        fs.mkdirSync(path.dirname(tempLuaPath), { recursive: true });
        fs.writeFileSync(tempLuaPath, content);
        fs.mkdirSync(path.dirname(outPath), { recursive: true });

        const decompilerPath = path.join(this.toolsPath, 'Decompile', 'unluac.jar');
        return new Promise(resolve => {
            exec(
                `java -jar "${decompilerPath}" "${tempLuaPath}" "${outPath}"`,
                error => {
                    if (error) {
                        const base = path.basename(outPath);
                        const errFile = path.join(path.dirname(outPath), `error_${base}.txt`);
                        fs.writeFileSync(errFile, error.toString());
                    }
                    resolve();
                }
            );
        });
    }

    async processFile(resourceDir, relativePath, cryptoInfo, resourceName, grantsData) {
        const srcFile = path.join(resourceDir, relativePath);
        const destFile = path.join(this.outputDir, resourceName, relativePath);
        this.emit('progress', { type: 'file_start', file: relativePath, resourceName });

        // If source is not encrypted (just copy)
        if (!this.verifyEncrypted(srcFile)) {
            fs.mkdirSync(path.dirname(destFile), { recursive: true });
            fs.writeFileSync(destFile, this.readFile(srcFile));
            this.stats.copied++;
            this.emit('progress', { type: 'file_copied', file: relativePath, resourceName });
            return null;
        }

        // First decryption attempt with default key
        let decrypted = this.decryptFXAP(srcFile, this.DefaultKey);
        if (!decrypted) {
            this.stats.failed++;
            this.emit('progress', { type: 'file_failed', file: relativePath, resourceName, error: 'Decryption failed' });
            return null;
        }

        let finalData = null;
        if (cryptoInfo.key) {
            finalData = this.decryptChunk(decrypted, cryptoInfo.key);
        }
        if (!finalData || !this.validateDecryption(finalData)) {
            if (cryptoInfo.altKey) {
                finalData = this.decryptChunk(decrypted, cryptoInfo.altKey);
            }
        }

        // Try all known grants from the token
        if (!finalData || !this.validateDecryption(finalData)) {
            for (const [id, keyHex] of Object.entries(grantsData.grants)) {
                const key = Buffer.from(keyHex, 'hex');
                const candidate = this.decryptChunk(decrypted, key);
                if (candidate && this.validateDecryption(candidate)) {
                    finalData = candidate;
                    let altKey = null;
                    if (grantsData.grants_clk && grantsData.grants_clk[id]) {
                        const clkKey = Buffer.from(grantsData.grants_clk[id], 'hex');
                        try {
                            altKey = this.calculateClientKey(clkKey, id);
                        } catch { }
                    }
                    return { foundNewId: true, newId: id, newKey: key, newAltKey: altKey };
                }
                if (grantsData.grants_clk && grantsData.grants_clk[id]) {
                    try {
                        const clkKey = Buffer.from(grantsData.grants_clk[id], 'hex');
                        const clientKey = this.calculateClientKey(clkKey, id);
                        const candidate2 = this.decryptChunk(decrypted, clientKey);
                        if (candidate2 && this.validateDecryption(candidate2)) {
                            finalData = candidate2;
                            return { foundNewId: true, newId: id, newKey: Buffer.from(grantsData.grants[id], 'hex'), newAltKey: clientKey };
                        }
                    } catch { }
                }
            }
        }

        if (!finalData || !this.validateDecryption(finalData)) {
            this.stats.failed++;
            this.emit('progress', { type: 'file_failed', file: relativePath, resourceName, error: 'No valid key found' });
            return null;
        }

        // Handle Lua files (decompile)
        if (relativePath.toLowerCase().endsWith('.lua')) {
            const magicString = '1b4c7561540019930d0a1a0a040808785';
            if (finalData.toString('hex').startsWith(magicString)) {
                await this.processLuaFile(finalData, destFile, resourceName, relativePath);
                this.stats.success++;
                this.emit('progress', { type: 'file_decompiled', file: relativePath, resourceName });
            } else {
                this.stats.failed++;
                this.emit('progress', { type: 'file_failed', file: relativePath, resourceName, error: 'Decrypted Lua has unexpected header (key mismatch?)' });
            }
        } else {
            // For non‑Lua files, just write the decrypted data
            if (finalData.slice(0, 4).toString('hex') === '52534337' || finalData.slice(0, 4).toString('hex') === '52534338') {
                fs.mkdirSync(path.dirname(destFile), { recursive: true });
                fs.writeFileSync(destFile, finalData);
                this.stats.copied++;
                this.emit('progress', { type: 'file_copied', file: relativePath, resourceName });
            } else {
                this.stats.failed++;
                this.emit('progress', { type: 'file_failed', file: relativePath, resourceName, error: 'Decrypted file has unknown header' });
            }
        }
        return null;
    }

    getAllFiles(dir) {
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        return entries.flatMap(entry => {
            const fullPath = path.join(dir, entry.name);
            return entry.isDirectory() ? this.getAllFiles(fullPath) : [fullPath];
        });
    }

    getSubdirectories(dir) {
        return fs.readdirSync(dir, { withFileTypes: true })
            .filter(e => e.isDirectory())
            .map(e => path.join(dir, e.name));
    }

    async resolveGrantsToken(keySource) {
        const isTxt = keySource.endsWith('.txt');
        const isTripleDotted = keySource.includes('.') && keySource.split('.').length === 3;
        if (!keySource || (!keySource.startsWith('cfxk_') && !isTxt && !isTripleDotted))
            throw new Error('Invalid key source format');

        if (isTxt) {
            return { success: true, grants_token: fs.readFileSync(keySource, 'utf8').trim() };
        }
        if (isTripleDotted) {
            return { success: true, grants_token: keySource.trim() };
        }
        const { data, status } = await axios.get(this.KeymasterUrl + keySource, {
            headers: { 'User-Agent': 'CitizenFX/1' }
        });
        if (status !== 200 || !data.success || !data.grants_token)
            throw new Error('Failed to fetch grants token');
        return data;
    }

    async decryptResource(resourcePath, resourceName, grantsToken) {
        const fxapPath = path.join(resourcePath, 'fxap.fxap');
        if (!fs.existsSync(fxapPath)) {
            this.emit('progress', { type: 'resource_error', resourceName, error: 'No .fxap file (resource is not FXAP-encrypted or dump incomplete)' });
            return;
        }

        const decryptedFXAP = this.decryptFXAP(fxapPath, this.DefaultKey);
        if (!decryptedFXAP) {
            this.emit('progress', { type: 'resource_error', resourceName, error: '.fxap is not valid FXAP (wrong header or corrupt). Re-dump with a fresh grants token from the same server session.' });
            return;
        }

        let resourceId = this.scanForId(decryptedFXAP);
        try {
            const grantsData = JSON.parse(Buffer.from(grantsToken.grants_token.split('.')[1], 'base64').toString('utf-8'));
            let resourceKey = grantsData.grants[resourceId] ? Buffer.from(grantsData.grants[resourceId], 'hex') : null;
            let resourceAltKey = (grantsData.grants_clk && grantsData.grants_clk[resourceId]) ? Buffer.from(grantsData.grants_clk[resourceId], 'hex') : null;
            let clientKey = null;
            if (resourceAltKey) {
                try {
                    clientKey = this.calculateClientKey(resourceAltKey, resourceId);
                } catch (err) {
                    this.emit('progress', { type: 'calc_fallback', resourceName, error: err.message });
                }
            }

            const allFiles = this.getAllFiles(resourcePath).filter(f => !f.endsWith('.fxap'));
            this.stats.total += allFiles.length;
            this.emit('progress', { type: 'resource_start', resourceName, resourceId, fileCount: allFiles.length });

            const cryptoInfo = { id: resourceId, key: resourceKey, altKey: clientKey };
            for (const file of allFiles) {
                if (this.stopRequested) {
                    this.emit('progress', { type: 'stopped', resourceName, error: 'Stopped by user' });
                    return;
                }
                const relPath = path.relative(resourcePath, file);
                const result = await this.processFile(resourcePath, relPath, cryptoInfo, resourceName, grantsData);
                this.stats.processed++;
                if (result && result.foundNewId) {
                    cryptoInfo.id = result.newId;
                    cryptoInfo.key = result.newKey;
                    cryptoInfo.altKey = result.newAltKey;
                    this.emit('progress', { type: 'key_updated', resourceName, newId: result.newId });
                }
            }
            this.emit('progress', { type: 'resource_complete', resourceName });
        } catch (err) {
            this.emit('progress', { type: 'resource_error', resourceName, error: err.message });
        }
    }

    async startDecryption(options) {
        this.setupDirs(options);
        this.stats = { total: 0, processed: 0, success: 0, failed: 0, copied: 0 };
        this.stopRequested = false;
        this.emit('progress', { type: 'start', message: 'Decryption started' });

        const resourceDirs = this.getSubdirectories(this.inputDir);
        const grantsToken = await this.resolveGrantsToken(options.keySource);

        for (const dir of resourceDirs) {
            if (this.stopRequested) {
                this.emit('stopped');
                return;
            }
            const resName = path.basename(dir);
            await this.decryptResource(dir, resName, grantsToken);
        }
        this.emit('complete', this.stats);
    }

    stop() {
        this.stopRequested = true;
    }
}

module.exports = FiveMDecryptor;