/**
 * Fixer Worker - ThePlug Toolkit
 * 
 * Receives a list of files ({input, output}) plus configuration.
 * Processes .ydr, .ydd, .yft model files to fix vertex buffers.
 * 
 * REQUIRED FILES (must be in FixerBin folder):
 * - vertexfixer.node (native Node.js addon)
 * - adhesive.dll (vertex fix helper)
 * 
 * REQUIRED FILES (must be in Rage folder):
 * - RageLib DLLs for reading/writing GTA V model files
 */

const path = require('path');
const fs = require('fs');

// Worker state
let rageLib = null;
let vertexFixer = null;
let adhesivePath = '';
let ragePath = '';
let binPath = '';

// Send message to main process
function send(data) {
    if (process.parentPort) {
        process.parentPort.postMessage(data);
    }
}

function log(message) {
    send({ log: message });
}

// Load dependencies
function loadDependencies() {
    try {
        // Load RageLib for GTA V model file handling
        const rageLibPath = path.join(ragePath, 'RageLib.node');
        if (fs.existsSync(rageLibPath)) {
            rageLib = require(rageLibPath);
            log('✓ RageLib loaded');
        } else {
            log('✗ RageLib.node not found at: ' + rageLibPath);
            return false;
        }

        // Load native vertex fixer addon
        const fixerPath = path.join(binPath, 'vertexfixer.node');
        if (fs.existsSync(fixerPath)) {
            vertexFixer = require(fixerPath);
            log('✓ VertexFixer loaded');
        } else {
            log('✗ vertexfixer.node not found at: ' + fixerPath);
            return false;
        }

        return true;
    } catch (err) {
        log('✗ Failed to load dependencies: ' + err.message);
        return false;
    }
}

// Legacy vertex fix (type 1) - swaps endianness
class VertexFixer {
    constructor(declarationMasks) {
        this.masks = declarationMasks || [];
    }

    fixBuffer(buffer, stride) {
        if (!buffer || buffer.length === 0) return 0;
        
        let fixed = 0;
        const vertexCount = Math.floor(buffer.length / stride);
        
        for (let i = 0; i < vertexCount; i++) {
            const offset = i * stride;
            // Swap endianness for each vertex component based on declaration
            for (const mask of this.masks) {
                if (offset + mask.offset + mask.size <= buffer.length) {
                    this.swapEndian(buffer, offset + mask.offset, mask.size);
                    fixed++;
                }
            }
        }
        
        return fixed;
    }

    swapEndian(buffer, offset, size) {
        if (size === 2) {
            const temp = buffer[offset];
            buffer[offset] = buffer[offset + 1];
            buffer[offset + 1] = temp;
        } else if (size === 4) {
            const temp0 = buffer[offset];
            const temp1 = buffer[offset + 1];
            buffer[offset] = buffer[offset + 3];
            buffer[offset + 1] = buffer[offset + 2];
            buffer[offset + 2] = temp1;
            buffer[offset + 3] = temp0;
        }
    }
}

// Process a single drawable
function processDrawable(drawable, filePath) {
    let fixedCount = 0;
    
    try {
        const geometries = drawable.getGeometries ? drawable.getGeometries() : [];
        
        for (const geometry of geometries) {
            const vertexBuffer = geometry.getVertexBuffer ? geometry.getVertexBuffer() : null;
            if (vertexBuffer) {
                // Try modern fix first (native addon)
                if (vertexFixer && vertexFixer.fixVertexBuffer) {
                    const result = vertexFixer.fixVertexBuffer(vertexBuffer, adhesivePath);
                    if (result.reloadRequired) {
                        // Reload adhesive.dll if requested
                        vertexFixer.reloadAdhesive(adhesivePath);
                    }
                    fixedCount += result.fixed || 0;
                } else {
                    // Fallback to legacy fix
                    const fixer = new VertexFixer([
                        { offset: 0, size: 4 },   // Position X
                        { offset: 4, size: 4 },   // Position Y
                        { offset: 8, size: 4 },   // Position Z
                        { offset: 12, size: 4 },  // Normal
                    ]);
                    const stride = geometry.getStride ? geometry.getStride() : 32;
                    fixedCount += fixer.fixBuffer(vertexBuffer, stride);
                }
            }
        }
    } catch (err) {
        log(`✗ Error processing drawable in ${path.basename(filePath)}: ${err.message}`);
    }
    
    return fixedCount;
}

// Process file based on extension
function processFile(inputPath, outputPath) {
    const ext = path.extname(inputPath).toLowerCase();
    let fixedCount = 0;
    
    try {
        // Ensure output directory exists
        fs.mkdirSync(path.dirname(outputPath), { recursive: true });
        
        if (!rageLib) {
            // If RageLib not loaded, just copy the file
            fs.copyFileSync(inputPath, outputPath);
            return 0;
        }
        
        if (ext === '.ydr') {
            // Drawable - single model
            const drawable = rageLib.loadDrawable(inputPath);
            fixedCount = processDrawable(drawable, inputPath);
            rageLib.saveDrawable(drawable, outputPath);
            
        } else if (ext === '.ydd') {
            // Drawable Dictionary - multiple models
            const dict = rageLib.loadDrawableDictionary(inputPath);
            const drawables = dict.getDrawables ? dict.getDrawables() : [];
            
            for (const drawable of drawables) {
                fixedCount += processDrawable(drawable, inputPath);
            }
            rageLib.saveDrawableDictionary(dict, outputPath);
            
        } else if (ext === '.yft') {
            // Fragment Type - vehicles, destructibles
            const frag = rageLib.loadFragType(inputPath);
            
            // Fix main drawables
            const drawables = frag.getDrawables ? frag.getDrawables() : [];
            for (const drawable of drawables) {
                fixedCount += processDrawable(drawable, inputPath);
            }
            
            // Fix cloth drawables
            const clothDrawables = frag.getClothDrawables ? frag.getClothDrawables() : [];
            for (const drawable of clothDrawables) {
                fixedCount += processDrawable(drawable, inputPath);
            }
            
            // Fix animation drawables
            const animDrawables = frag.getAnimDrawables ? frag.getAnimDrawables() : [];
            for (const drawable of animDrawables) {
                fixedCount += processDrawable(drawable, inputPath);
            }
            
            rageLib.saveFragType(frag, outputPath);
            
        } else {
            // Unknown extension, just copy
            fs.copyFileSync(inputPath, outputPath);
        }
        
        if (fixedCount > 0) {
            log(`✓ Fixed ${fixedCount} vertex buffers in ${path.basename(inputPath)}`);
        }
        
    } catch (err) {
        log(`✗ Failed to process ${path.basename(inputPath)}: ${err.message}`);
        // Copy original on error
        try {
            fs.copyFileSync(inputPath, outputPath);
        } catch {}
    }
    
    return fixedCount;
}

// Main worker entry point
function main(config) {
    const { files, workerId, adhesivePath: ap, ragePath: rp, binPath: bp } = config;
    
    adhesivePath = ap;
    ragePath = rp;
    binPath = bp;
    
    log(`Worker ${workerId} starting with ${files.length} files`);
    
    // Load dependencies
    const loaded = loadDependencies();
    if (!loaded) {
        log(`Worker ${workerId}: Running in copy-only mode (dependencies not available)`);
    }
    
    let totalFixed = 0;
    let processed = 0;
    
    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const fixed = processFile(file.input, file.output);
        totalFixed += fixed;
        processed++;
        
        // Report progress
        send({
            progress: {
                current: i + 1,
                total: files.length
            }
        });
    }
    
    // Report completion
    send({
        done: true,
        fixed: totalFixed,
        processed: processed
    });
}

// Listen for messages from main process
if (process.parentPort) {
    process.parentPort.on('message', (config) => {
        main(config);
    });
}
