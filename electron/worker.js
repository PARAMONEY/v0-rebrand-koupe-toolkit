/**
 * Vertex Fixer Worker - ThePlug Toolkit
 * 
 * Receives a list of files ({input, output}) plus configuration (workerId, ragePath, binPath, adhesivePath).
 * Loads dependencies: RageLib (for reading/writing GTA V model files) and vertexfixer.node native addon.
 * 
 * Processes files based on extension:
 * - .ydr (drawable) → fixes all geometry groups
 * - .ydd (drawable dictionary) → fixes each contained drawable
 * - .yft (frag type) → fixes drawables, cloth drawables, and animation drawables
 * 
 * Vertex fixing uses two methods:
 * - Legacy (type 1) – Swaps endianness of vertex data according to declaration masks
 * - Modern (type 2) – Delegates to native addon for complex fixes
 */

const path = require('path');
const fs = require('fs');

let workerData = null;
let RageLib = null;
let addon = null;

function send(message) {
    process.parentPort.postMessage(message);
}

process.parentPort.on('message', (msg) => {
    workerData = msg.files;   // { files: [{input, output}], workerId, ragePath, binPath, adhesivePath }
    run();
});

class VertexFixer {
    // Apply vertex fixes for legacy vertex declarations (type 1)
    static fixLegacy(vertexBuffer) {
        if (!vertexBuffer || !vertexBuffer.m_pVertexData || !vertexBuffer.declDataRaw) return 0;

        const vertexData = vertexBuffer.m_pVertexData;
        const vertexCount = vertexBuffer.m_dwVertexCount;
        const vertexSize = vertexBuffer.m_wVertexSize;
        let fixedCount = 0;

        for (let i = 0; i < vertexCount; i++) {
            const offset = i * vertexSize;
            let written = 0;
            const declMask = vertexData.readUInt32LE(0);
            const declInfo = vertexData.readBigUInt64LE(8);

            for (let bit = 0; bit < 32; bit++) {
                if (!(declMask & (1 << bit))) continue;

                const type = Number((declInfo >> BigInt(4 * bit)) & 0xfn);
                const pos = offset + written;

                switch (type) {
                    case 0: case 2: case 4: case 8: case 9: case 10:
                        this.swapDWord(vertexBuffer.m_pVertexData, pos);
                        written += 4;
                        fixedCount += 1;
                        break;
                    case 1:
                        this.swapWord(vertexBuffer.m_pVertexData, pos);
                        this.swapWord(vertexBuffer.m_pVertexData, pos + 2);
                        written += 4;
                        fixedCount += 2;
                        break;
                    case 3:
                        this.swapWord(vertexBuffer.m_pVertexData, pos);
                        this.swapWord(vertexBuffer.m_pVertexData, pos + 2);
                        this.swapWord(vertexBuffer.m_pVertexData, pos + 4);
                        this.swapWord(vertexBuffer.m_pVertexData, pos + 6);
                        written += 8;
                        fixedCount += 4;
                        break;
                    case 5:
                        this.swapDWord(vertexBuffer.m_pVertexData, pos);
                        this.swapDWord(vertexBuffer.m_pVertexData, pos + 4);
                        written += 8;
                        fixedCount += 2;
                        break;
                    case 6:
                        this.swapDWord(vertexBuffer.m_pVertexData, pos);
                        this.swapDWord(vertexBuffer.m_pVertexData, pos + 4);
                        this.swapDWord(vertexBuffer.m_pVertexData, pos + 8);
                        written += 12;
                        fixedCount += 3;
                        break;
                    case 7:
                        this.swapDWord(vertexBuffer.m_pVertexData, pos);
                        this.swapDWord(vertexBuffer.m_pVertexData, pos + 4);
                        this.swapDWord(vertexBuffer.m_pVertexData, pos + 8);
                        this.swapDWord(vertexBuffer.m_pVertexData, pos + 12);
                        written += 16;
                        fixedCount += 4;
                        break;
                    default: break;
                }
            }
        }
        vertexBuffer.escrow40.fill(0);
        return fixedCount;
    }

    static swapWord(buffer, offset) {
        const val = buffer.readUInt16LE(offset);
        buffer.writeUInt16LE(((val >> 8) | ((val & 0xff) << 8)) >>> 0, offset);
    }

    static swapDWord(buffer, offset) {
        const val = buffer.readUInt32LE(offset);
        buffer.writeUInt32LE(
            ((val >>> 24) & 0xff) |
            ((val >>> 8) & 0xff00) |
            ((val << 8) & 0xff0000) |
            ((val << 24) >>> 0),
            offset
        );
    }
}

function applyFixToDrawable(drawable) {
    const fixType = drawable.m_fixType;
    if (fixType === 0) return false;
    if (fixType === 1) {
        VertexFixer.fixLegacy(drawable);
        return true;
    }
    if (fixType === 2) {
        try {
            const fixData = {
                vertexData: drawable.m_pVertexData,
                declaration: drawable.declDataRaw.slice(0, 16),
                escrow40: drawable.escrow40,
                escrow44: drawable.escrow44,
                escrow54: drawable.escrow54,
                vertexCount: drawable.m_dwVertexCount,
                vertexSize: drawable.m_wVertexSize
            };
            const fixedBuffer = addon.applyFix(fixData);
            for (let i = 0; i < fixedBuffer.length; i++) {
                drawable.m_pVertexData[i] = fixedBuffer[i];
            }
            drawable.escrow40.fill(0);
            drawable.escrow44.fill(0);
            drawable.escrow54.fill(0);
            return true;
        } catch (err) {
            if (err.message && err.message.includes('reloadAdhesive')) {
                send({ log: `[W${workerData.workerId}] Reloading adhesive...` });
                try { addon.reloadAdhesive(); } catch {}
            }
            throw err;
        }
    }
    return false;
}

function fixGeometries(geometries) {
    let fixed = 0;
    if (!geometries) return 0;
    for (const geom of geometries) {
        if (!geom) continue;
        for (let i = 0; i < 4; i++) {
            try {
                const vertexBuffer = geom.m_vertexBuffers[i];
                if (vertexBuffer && applyFixToDrawable(vertexBuffer)) fixed++;
            } catch (err) {}
        }
    }
    return fixed;
}

function fixDrawable(drawable) {
    let fixed = 0;
    for (const geomGroup of drawable.m_geometryGroups) {
        if (!geomGroup?.m_geometries) continue;
        for (const geom of geomGroup.m_geometries.items) {
            if (!geom?.m_geometries?.items) continue;
            fixed += fixGeometries(geom.m_geometries.items);
        }
    }
    return fixed;
}

function fixDrawableDict(drawableDict) {
    let fixed = 0;
    for (const group of drawableDict.m_groups || []) {
        if (!group?.items) continue;
        for (const drawable of group.items) {
            if (!drawable?.m_geometries?.items) continue;
            fixed += fixGeometries(drawable.m_geometries.items);
        }
    }
    return fixed;
}

function fixFragType(fragType) {
    let fixed = 0;
    for (const drawable of fragType.m_drawables) {
        if (!drawable) continue;
        try {
            fixed += fixDrawable(drawable);
        } catch (err) {}
    }
    if (fragType.m_pDrawable) fixed += fixDrawableDict(fragType.m_pDrawable);
    if (fragType.m_clothDrawable) fixed += fixDrawableDict(fragType.m_clothDrawable);
    const animDrawables = fragType.m_animDrawable?.m_drawables?.items;
    if (animDrawables) {
        for (const ad of animDrawables) {
            if (ad?.m_pDrawable) fixed += fixDrawableDict(ad.m_pDrawable);
        }
    }
    return fixed;
}

function processFile(inputPath, outputPath) {
    let fixed = 0;
    try {
        const resource = new RageLib.ResourceData(inputPath);
        if (!resource.isValid) {
            send({ log: `[W${workerData.workerId}] ✗ ${path.basename(inputPath)} is not a valid resource` });
            return 0;
        }
        const data = resource.getData();
        const ext = path.extname(inputPath).toLowerCase();

        if (ext === '.ydr') {
            const drawable = new RageLib.Drawable(data, 0, resource);
            fixed = fixDrawable(drawable);
        } else if (ext === '.ydd') {
            const dictionary = new RageLib.Dictionary(data, 0, resource, RageLib.Drawable);
            for (const item of dictionary.m_data.items) {
                if (item) fixed += fixDrawable(item);
            }
        } else if (ext === '.yft') {
            const frag = new RageLib.FragType(data, 0, resource);
            if (frag.m_drawableCount > 0) {
                for (const drawable of frag.m_drawables) {
                    try { fixDrawable(drawable); } catch {}
                }
            }
            if (frag.m_pDrawable) fixed += fixDrawableDict(frag.m_pDrawable);
            if (frag.m_clothDrawable) fixed += fixDrawableDict(frag.m_clothDrawable);
            const animDrawables = frag.m_animDrawable?.m_drawables?.items;
            if (animDrawables) {
                for (const ad of animDrawables) {
                    if (ad?.m_pDrawable) fixed += fixDrawableDict(ad.m_pDrawable);
                }
            }
        }

        fs.mkdirSync(path.dirname(outputPath), { recursive: true });
        resource.saveNewFile(outputPath);
        send({ log: `[W${workerData.workerId}] ✓ ${path.basename(inputPath)} → fixed ${fixed} buffers` });
    } catch (err) {
        send({ log: `[W${workerData.workerId}] ✗ ${path.basename(inputPath)}: ${err.message}` });
        try {
            fs.mkdirSync(path.dirname(outputPath), { recursive: true });
            fs.copyFileSync(inputPath, outputPath);
        } catch (copyErr) {}
    }
    return fixed;
}

function run() {
    try {
        // Load RageLib
        RageLib = require(path.join(workerData.ragePath, 'RageLib'));
    } catch (err) {
        send({ log: `[W${workerData.workerId}] Failed to load RageLib: ${err.message}` });
        send({ done: true, fixed: 0, processed: 0 });
        process.exit(0);
    }

    try {
        // Load native vertex fixer addon
        addon = require(path.join(workerData.binPath, 'vertexfixer.node'));
        addon.reloadAdhesive(workerData.adhesivePath);
    } catch (err) {
        send({ log: `[W${workerData.workerId}] ✗ Failed to load native addon: ${err.message}` });
        send({ done: true, fixed: 0, processed: 0 });
        process.exit(0);
    }

    const { ResourceData, Drawable, Dictionary, FragType } = RageLib;
    let totalFixed = 0;
    let processed = 0;

    try {
        for (const file of workerData.files) {
            try {
                totalFixed += processFile(file.input, file.output);
            } catch (err) {
                send({ log: `[W${workerData.workerId}] Error processing ${file.input}: ${err.message}` });
            }
            processed++;
            send({ progress: { current: processed, total: workerData.files.length } });
        }
    } catch (err) {
        send({ log: `[W${workerData.workerId}] Worker error: ${err.message}` });
    }

    send({ done: true, fixed: totalFixed, processed: processed });
}
