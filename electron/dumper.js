const { EventEmitter } = require('events');
const { execSync, execFile } = require('child_process');
const crypto = require('crypto');
const axios = require('axios');
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');

// PowerShell script to find the CitizenFX token in FiveM's memory
const TOKEN_FINDER_SCRIPT = `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Diagnostics;
using System.Text;
using System.Text.RegularExpressions;

public class TokenFinder {
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern IntPtr OpenProcess(uint access, bool inherit, int pid);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern IntPtr VirtualQueryEx(IntPtr hProcess, IntPtr lpAddress, out MEMORY_BASIC_INFORMATION lpBuffer, IntPtr dwLength);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool ReadProcessMemory(IntPtr hProcess, IntPtr lpBaseAddress, byte[] lpBuffer, IntPtr nSize, out IntPtr bytesRead);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool CloseHandle(IntPtr hObject);

    [StructLayout(LayoutKind.Sequential)]
    public struct MEMORY_BASIC_INFORMATION {
        public IntPtr BaseAddress;
        public IntPtr AllocationBase;
        public uint AllocationProtect;
        public IntPtr RegionSize;
        public uint State;
        public uint Protect;
        public uint Type;
    }

    public static string Find() {
        Process[] procs = Process.GetProcesses();
        int pid = -1;
        Regex rx = new Regex("FiveM(_b[0-9]+)?_GTAProcess", RegexOptions.IgnoreCase);
        foreach (Process p in procs) {
            try { if (rx.IsMatch(p.ProcessName)) { pid = p.Id; break; } } catch { }
        }
        if (pid < 0) return "ERROR:FiveM process not found. Make sure FiveM is running and you are connected to a server.";

        IntPtr handle = OpenProcess(0x0410, false, pid);
        if (handle == IntPtr.Zero) return "ERROR:Failed to open FiveM process. Try running as administrator.";

        string marker = "X-CitizenFX-Token: ";
        IntPtr address = IntPtr.Zero;
        MEMORY_BASIC_INFORMATION mbi;
        IntPtr mbiSize = (IntPtr)Marshal.SizeOf(typeof(MEMORY_BASIC_INFORMATION));

        while (VirtualQueryEx(handle, address, out mbi, mbiSize) != IntPtr.Zero) {
            long regionSize = mbi.RegionSize.ToInt64();
            bool isCommit = (mbi.State == 0x1000);
            bool isReadable = ((mbi.Protect & 0x04) != 0 || (mbi.Protect & 0x02) != 0);
            bool isGuard = ((mbi.Protect & 0x100) != 0);

            if (isCommit && isReadable && !isGuard && regionSize > 0 && regionSize <= 67108864) {
                byte[] buffer = new byte[regionSize];
                IntPtr bytesRead;
                if (ReadProcessMemory(handle, mbi.BaseAddress, buffer, (IntPtr)regionSize, out bytesRead)) {
                    string data = Encoding.ASCII.GetString(buffer, 0, (int)bytesRead.ToInt64());
                    int idx = data.IndexOf(marker);
                    if (idx >= 0) {
                        int start = idx + marker.Length;
                        int end = data.IndexOf((char)0, start);
                        if (end < 0 || end > start + 200) end = start + 200;
                        string token = data.Substring(start, end - start).Trim();
                        CloseHandle(handle);
                        return token;
                    }
                }
            }
            long next = mbi.BaseAddress.ToInt64() + regionSize;
            if (next <= address.ToInt64()) break;
            address = new IntPtr(next);
        }
        CloseHandle(handle);
        return "ERROR:CitizenFX token not found in memory. Make sure you are connected to a server in FiveM.";
    }
}
"@
Write-Output ([TokenFinder]::Find())
`;

// Helper: XOR bytes with a repeating 16-byte key (0x69 repeated)
function xorBytes(input) {
    const key = Buffer.alloc(16, 0x69);
    const result = Buffer.alloc(32);
    for (let i = 0; i < 32 && i < input.length; i++) {
        result[i] = input[i] ^ key[i % 16];
    }
    return result;
}

// Helper: Sanitize file/folder names
function safeName(name) {
    return name.replace(/[<>:"/\\|?*]/g, '_');
}

class FiveMDumper extends EventEmitter {
    constructor(options = {}) {
        super();
        this.maxWorkers = options.maxWorkers || 12;
        this.outputDir = options.outputDir || './Dumper_Output';
        this.tempDir = options.tempDir || './temp';
        this.resourcesDir = options.resourcesDir || './Grants';
        this.binPath = options.binPath || path.join(__dirname, 'DumperBin');
        this.token = null;
        this.baseUrl = null;
        this.resources = [];
        this.stats = {
            totalBytes: 0,
            filesProcessed: 0,
            filesTotal: 0,
            errors: 0,
            startTime: null,
            speed: 0,
            resourcesDone: 0,
            resourcesTotal: 0
        };
        this._stopRequested = false;
        this._speedSamples = [];
        // HTTP client with custom agent (ignore SSL errors)
        this.httpClient = axios.create({
            httpsAgent: new https.Agent({ rejectUnauthorized: false }),
            timeout: 60000,
            responseType: 'arraybuffer',
            headers: { 'User-Agent': 'CitizenFX/1' }
        });
    }

    log(type, message) {
        this.emit('log', { type, message, timestamp: new Date().toLocaleTimeString() });
    }

    _updateSpeed(bytes) {
        this.stats.totalBytes += bytes;
        const now = Date.now();
        this._speedSamples.push({ time: now, bytes });
        const cutoff = now - 3000;
        this._speedSamples = this._speedSamples.filter(s => s.time > cutoff);
        const totalBytes = this._speedSamples.reduce((sum, s) => sum + s.bytes, 0);
        const duration = (now - (this._speedSamples[0]?.time || now)) / 1000 || 1;
        this.stats.speed = totalBytes / duration;
        this.emit('stats', { ...this.stats });
    }

    _extractToken() {
        this.log('info', 'Scanning FiveM process memory for auth token (may take up to 90s on first run)...');
        const scriptPath = path.join(os.tmpdir(), `theplug_token_${Date.now()}.ps1`);
        try {
            fs.writeFileSync(scriptPath, TOKEN_FINDER_SCRIPT);
            const output = execSync(`powershell -ExecutionPolicy Bypass -File "${scriptPath}"`, {
                encoding: 'utf8',
                timeout: 90000,
                windowsHide: true
            }).trim();
            if (output.startsWith('ERROR:')) throw new Error(output.substring(6));
            this.token = output;
            this.httpClient.defaults.headers['X-CitizenFX-Token'] = output;
            this.log('success', 'Auth token extracted successfully');
            return output;
        } catch (err) {
            if (err.killed || (err.message && err.message.includes('ETIMEDOUT')) || (err.message && err.message.includes('SIGTERM'))) {
                throw new Error('Token scan timed out. PowerShell .NET compile can be slow the first time. Make sure FiveM is running AND connected to the target server, then try again.');
            }
            throw err;
        } finally {
            try { fs.unlinkSync(scriptPath); } catch {}
        }
    }

    async resolveServer(serverUrl) {
        if (!serverUrl.startsWith('http')) serverUrl = 'http://' + serverUrl;
        this.log('info', 'Resolving server: ' + serverUrl);
        const response = await this.httpClient.get(serverUrl, { maxRedirects: 5, responseType: 'text' });
        let redirect = (response.headers.location || '').replace(/\/$/, '');
        if (!redirect) throw new Error('Server did not provide redirect endpoint');
        let base = redirect;
        if (!base.startsWith('http://') && !base.startsWith('https://')) {
            base = /^\d/.test(base) ? 'http://' + base : 'http://' + base;
        }
        this.baseUrl = base;
        this.log('success', 'Server resolved: ' + base);
        return base;
    }

    async getConfiguration() {
        this.log('info', 'Fetching server resource configuration...');
        let url = this.baseUrl + '/client';
        const postData = 'method=getConfiguration';
        const options = { responseType: 'json', headers: { 'Content-Type': 'text/plain' } };
        let response;
        try {
            response = await this.httpClient.post(url, postData, options);
        } catch {
            // Fallback: try getEndpoints first
            const endpointsRes = await this.httpClient.get(url, { params: { method: 'getEndpoints', token: this.token }, ...options });
            const endpoints = endpointsRes.data;
            if (Array.isArray(endpoints) && endpoints.length > 0) {
                this.baseUrl = 'http://' + endpoints[0];
                url = this.baseUrl + '/client';
                response = await this.httpClient.get(url, { params: { method: 'getConfiguration' }, ...options });
            } else {
                throw new Error('Failed to resolve server endpoints');
            }
        }
        const config = response.data;
        const serverPort = (this.baseUrl.match(/:(\d+)/) || [])[1] || '30120';
        fs.mkdirSync(this.resourcesDir, { recursive: true });
        if (config.grants_token) {
            fs.writeFileSync(path.join(this.resourcesDir, `${serverPort}.txt`), config.grants_token, 'utf8');
        }
        this.resources = config.resources || [];
        const resourceSummary = this.resources.map(r => ({
            name: r.name,
            fileCount: Object.keys(r.files || {}).length,
            streamFileCount: Object.keys(r.streamFiles || {}).length
        }));
        const totalFiles = resourceSummary.reduce((sum, r) => sum + r.fileCount + r.streamFileCount, 0);
        this.log('success', `Found ${this.resources.length} resources (${totalFiles} total files)`);
        this.emit('resources', resourceSummary);
        return resourceSummary;
    }

    async connectAndConfig(serverUrl) {
        this._stopRequested = false;
        await this.resolveServer(serverUrl);
        this._extractToken();
        return await this.getConfiguration();
    }

    async dumpResources(resourceNames) {
        const targets = resourceNames
            ? this.resources.filter(r => resourceNames.includes(r.name))
            : [...this.resources];
        if (targets.length === 0) {
            this.log('warn', 'No resources to dump');
            return;
        }
        this._stopRequested = false;
        this.stats = {
            totalBytes: 0,
            filesProcessed: 0,
            filesTotal: 0,
            errors: 0,
            startTime: Date.now(),
            speed: 0,
            resourcesDone: 0,
            resourcesTotal: targets.length
        };
        this._speedSamples = [];
        const totalFiles = targets.reduce((sum, r) => sum + Object.keys(r.files || {}).length + Object.keys(r.streamFiles || {}).length, 0);
        this.stats.filesTotal = totalFiles;
        this.emit('stats', { ...this.stats });
        this.log('info', `Starting dump: ${targets.length} resources, ${totalFiles} files`);
        for (const resource of targets) {
            if (this._stopRequested) {
                this.log('info', 'Dump cancelled by user');
                break;
            }
            try {
                await this.fetchResource(resource);
                this.stats.resourcesDone++;
                this.emit('stats', { ...this.stats });
            } catch (err) {
                this.stats.errors++;
                this.log('error', `Resource "${resource.name}" failed: ${err.message}`);
                this.emit('stats', { ...this.stats });
            }
        }
        const elapsed = ((Date.now() - this.stats.startTime) / 1000).toFixed(1);
        this.log('success', `Dump complete — ${this.stats.filesProcessed} files, ${this.stats.errors} errors, ${elapsed}s`);
        this.emit('complete', { ...this.stats });
    }

    async fetchResource(resource) {
        const uriParts = resource.uri.split('#');
        if (uriParts.length < 2) throw new Error('Invalid resource URI');
        const decoded = Buffer.from(uriParts[1], 'base64');
        const keyMaterial = decoded.slice(0x13);
        const ivMaterial = decoded.slice(0x35, 0x3d);
        const xorKey = xorBytes(keyMaterial);
        const safeNameRes = safeName(resource.name);
        const outputRoot = path.join(this.outputDir, safeNameRes);
        const tempRoot = path.join(this.tempDir, safeNameRes);
        const files = [];
        for (const [fname, hash] of Object.entries(resource.files || {})) {
            files.push({ fname, hash, stream: false });
        }
        for (const [fname, data] of Object.entries(resource.streamFiles || {})) {
            files.push({ fname, hash: data.hash, stream: true });
        }
        if (files.length === 0) {
            this.log('info', `"${resource.name}" has no files, skipping`);
            return;
        }
        this.log('info', `"${resource.name}" — ${files.length} files`);
        const activeWorkers = [];
        let running = 0;
        const maxWorkers = this.maxWorkers;
        const workerPromises = [];
        for (const file of files) {
            if (this._stopRequested) break;
            while (running >= maxWorkers) {
                await new Promise(resolve => setTimeout(resolve, 50));
            }
            running++;
            const worker = (async () => {
                try {
                    const fileServer = resource.fileServer || this.baseUrl + '/files';
                    const encodedName = encodeURIComponent(file.fname).replace(/%2F/g, '/');
                    const url = `${fileServer}/${resource.name}/${encodedName}?hash=${file.hash}`;
                    const expectedHash = crypto.createHmac('sha256', xorKey).update(file.fname).digest();
                    let outPath;
                    if (file.stream) {
                        outPath = path.join(outputRoot, 'stream', file.fname);
                    } else {
                        if (file.fname.toLowerCase().endsWith('.rpf')) {
                            outPath = path.join(tempRoot, file.fname);
                        } else {
                            outPath = path.join(outputRoot, file.fname);
                        }
                    }
                    await this._downloadDecrypt(url, expectedHash, ivMaterial, outPath);
                    if (file.fname.toLowerCase().endsWith('.rpf')) {
                        this._unpackRpf(outPath, outputRoot);
                    }
                    this.stats.filesProcessed++;
                    this.emit('stats', { ...this.stats });
                } catch (err) {
                    this.stats.errors++;
                    this.log('error', `${resource.name}/${file.fname} — ${err.message}`);
                    this.emit('stats', { ...this.stats });
                } finally {
                    running--;
                }
            })();
            workerPromises.push(worker);
        }
        await Promise.all(workerPromises);
        if (fs.existsSync(tempRoot)) {
            fs.rmSync(tempRoot, { recursive: true, force: true });
        }
        this.log('success', `"${resource.name}" dumped successfully`);
    }

    async _downloadDecrypt(url, expectedHash, iv, outPath) {
        const start = Date.now();
        const response = await this.httpClient.get(url, { responseType: 'arraybuffer' });
        const data = Buffer.from(response.data);
        this._updateSpeed(data.length);
        let decrypted;
        try {
            const chacha = require('chacha20');
            decrypted = chacha.decrypt(expectedHash, iv, data);
        } catch {
            try {
                const chacha = require('chacha20');
                decrypted = chacha.decrypt(expectedHash, iv.subarray(0, 8), data);
            } catch (err) {
                throw new Error('Decrypt failed: ' + err.message);
            }
        }
        if (outPath.toLowerCase().endsWith('.rpf') && !decrypted.slice(0, 3).equals(Buffer.from('RPF'))) {
            throw new Error('RPF signature mismatch after decryption');
        }
        fs.mkdirSync(path.dirname(outPath), { recursive: true });
        fs.writeFileSync(outPath, decrypted);
        const elapsed = Date.now() - start;
        const sizeMB = (data.length / 1024 / 1024).toFixed(2);
        this.log('info', `↓ ${path.basename(outPath)} (${sizeMB} MB) ${elapsed}ms`);
    }

    _unpackRpf(rpfPath, destDir) {
        const unpacker = path.join(this.binPath, 'unpack_rpf.exe');
        if (!fs.existsSync(unpacker)) {
            this.log('warn', 'unpack_rpf.exe not found, cannot extract .rpf');
            return;
        }
        fs.mkdirSync(destDir, { recursive: true });
        execSync(`"${unpacker}" "${path.resolve(rpfPath)}" "${path.resolve(destDir)}"`, {
            timeout: 120000,
            windowsHide: true
        });
    }

    stop() {
        this._stopRequested = true;
        this.log('warn', 'Stop requested — finishing current downloads...');
    }
}

module.exports = FiveMDumper;
