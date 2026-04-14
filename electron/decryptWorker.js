/**
 * Decrypt Worker - ThePlug Toolkit
 * 
 * Runs in a utility process to handle FXAP decryption.
 * Receives configuration via postMessage and reports progress back.
 */

function send(msg) {
    try { process.parentPort.postMessage(msg); } catch (_) {}
}

process.on('uncaughtException', (err) => {
    send({ type: 'error', message: 'Worker crash: ' + (err.stack || err.message || String(err)) });
    send({ type: 'done' });
});

process.on('unhandledRejection', (err) => {
    send({ type: 'error', message: 'Worker rejection: ' + (err && err.stack ? err.stack : String(err)) });
    send({ type: 'done' });
});

process.parentPort.on('message', (e) => {
    var config = e.data;
    runDecrypt(config).then(function () {
        send({ type: 'done' });
    }).catch(function (err) {
        send({ type: 'error', message: 'Decrypt error: ' + (err.stack || err.message || String(err)) });
        send({ type: 'done' });
    });
});

async function runDecrypt(config) {
    var FiveMDecryptor;
    try {
        FiveMDecryptor = require('./decryptor');
    } catch (loadErr) {
        send({ type: 'error', message: 'Failed to load decryptor module: ' + (loadErr.stack || loadErr.message) });
        return;
    }

    var decryptor = new FiveMDecryptor();

    decryptor.overridePaths({
        decryptBinPath: config.decryptBinPath,
        fiveMPath: config.fiveMPath,
        toolsPath: config.toolsPath
    });

    decryptor.on('progress', function (d) { send({ type: 'progress', data: d }); });
    decryptor.on('complete', function (d) { send({ type: 'complete', data: d }); });

    await decryptor.startDecryption({
        inputDir: config.inputDir,
        outputDir: config.outputDir,
        tempDir: config.tempDir,
        keySource: config.keySource
    });
}
