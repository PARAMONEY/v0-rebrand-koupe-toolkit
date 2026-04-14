/**
 * Decrypt Worker - ThePlug Toolkit
 * 
 * Runs in a utility process to handle FXAP decryption.
 * Receives configuration via postMessage and reports progress back.
 */

const FiveMDecryptor = require('./decryptor');

// Send message to main process
function send(type, data) {
    if (process.parentPort) {
        process.parentPort.postMessage({ type, data });
    }
}

// Main worker entry
async function main(config) {
    const decryptor = new FiveMDecryptor();
    
    // Configure paths
    decryptor.configure({
        decryptBinPath: config.decryptBinPath,
        fiveMPath: config.fiveMPath,
        toolsPath: config.toolsPath
    });
    
    // Forward progress events
    decryptor.on('progress', (data) => {
        send('progress', data);
    });
    
    decryptor.on('complete', (stats) => {
        send('decrypt-complete', stats);
        send('done', null);
    });
    
    decryptor.on('stopped', () => {
        send('progress', { type: 'stopped', message: 'Decryption stopped by user' });
        send('done', null);
    });
    
    try {
        await decryptor.startDecryption({
            inputDir: config.inputDir,
            outputDir: config.outputDir,
            tempDir: config.tempDir,
            keySource: config.keySource
        });
    } catch (err) {
        send('error', { message: err.message || String(err) });
        send('done', null);
    }
}

// Listen for messages from main process
if (process.parentPort) {
    process.parentPort.on('message', (config) => {
        main(config);
    });
}
