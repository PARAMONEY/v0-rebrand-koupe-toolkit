# ThePlug Toolkit - Setup Guide

## Required Files You Must Provide

The toolkit requires native binaries that cannot be distributed here. You need to place these files in the correct folders:

### Folder Structure

```
electron/
├── main.js
├── preload.js
├── worker.js
├── decryptWorker.js
├── pipeline.js
├── decryptor.js
├── dumper.js              ← YOU NEED TO PROVIDE
├── package.json
├── icon.ico               ← Your app icon
├── renderer/
│   └── index.html         ← UI (from Next.js build or original)
├── DumperBin/
│   └── (dumper binaries)  ← YOU NEED TO PROVIDE
├── DecryptBin/
│   ├── Calculator.exe     ← YOU NEED TO PROVIDE
│   └── (other decrypt tools)
├── FixerBin/
│   ├── vertexfixer.node   ← YOU NEED TO PROVIDE (native addon)
│   └── adhesive.dll       ← YOU NEED TO PROVIDE
├── Rage/
│   └── RageLib.node       ← YOU NEED TO PROVIDE (GTA V model library)
└── Tools/
    └── Decompile/
        └── unluac.jar     ← Lua decompiler (download from unluac project)
```

## Required Binaries

### 1. DumperBin Folder
Contains the FiveM server resource dumper. Files needed:
- Dumper executable and dependencies
- Network/protocol handlers

### 2. DecryptBin Folder
Contains FXAP decryption tools:
| File | Purpose |
|------|---------|
| `Calculator.exe` | Calculates client keys from encrypted keys + FiveM.app |

### 3. FixerBin Folder
Contains vertex buffer fixing tools:
| File | Purpose |
|------|---------|
| `vertexfixer.node` | Native Node.js addon for binary vertex fixes |
| `adhesive.dll` | Helper DLL for complex vertex operations |

### 4. Rage Folder
Contains RageLib for GTA V model files:
| File | Purpose |
|------|---------|
| `RageLib.node` | Native addon for reading/writing .ydr, .ydd, .yft files |

### 5. Tools Folder
Contains decompilers and utilities:
| File | Purpose |
|------|---------|
| `Decompile/unluac.jar` | Lua bytecode decompiler (requires Java) |

## Missing File: dumper.js

You need to provide the `dumper.js` module. This should export a class with:

```javascript
const { EventEmitter } = require('events');

class Dumper extends EventEmitter {
    constructor(options) {
        super();
        this.maxWorkers = options.maxWorkers || 12;
        this.outputDir = options.outputDir;
        this.tempDir = options.tempDir;
        this.resourcesDir = options.resourcesDir;
        this.binPath = options.binPath;
        this.stats = { filesProcessed: 0 };
    }

    // Resolve server URL to IP:port
    async resolveServer(serverUrl) { }
    
    // Get server resource configuration
    async getConfiguration() { }
    
    // Connect to server
    async connect(serverUrl) { }
    
    // Dump a single resource
    async dumpResource(resourceName) { }
    
    // Dump multiple resources
    async dumpResources(resourceNames) { }
    
    // Dump all resources
    async dumpAll() { }
    
    // Stop dumping
    stop() { }
    stopAll() { }
}

module.exports = Dumper;
```

## Installation

1. Place all required binaries in their folders
2. Install dependencies:
   ```bash
   cd electron
   npm install
   ```

3. Run in development:
   ```bash
   npm start
   ```

4. Build for distribution:
   ```bash
   npm run build:win
   ```

## FiveM.app Path

The decryptor automatically looks for FiveM.app in:
- `%LOCALAPPDATA%/FiveM.app/FiveM.app`
- `%LOCALAPPDATA%/FiveM.app`

If not found, you can specify it manually in the app.

## Data Folders (Created Automatically)

When you run the app, it creates these folders next to the executable:
```
Data/
├── Grants/           ← Place grants.txt files here
├── Dumper_Output/    ← Dumped resources
├── Decrypt_Input/    ← Files to decrypt
├── Decrypt_Output/   ← Decrypted files
├── Fixer_Input/      ← Files to fix
├── Fixer_Output/     ← Fixed files
├── SmartAuto_Output/ ← Pipeline output
├── Completed/        ← Archived runs
├── temp/             ← Temporary files
└── error.log         ← Error log
```

## Troubleshooting

### "RageLib.node not found"
Ensure you have the compiled RageLib native addon in the Rage folder.

### "vertexfixer.node not found"
Ensure you have the compiled vertex fixer native addon in the FixerBin folder.

### "Calculator.exe failed"
- Ensure FiveM.app is installed
- The path to FiveM.app must be correct
- Calculator.exe must be in DecryptBin folder

### "No grants token found"
- Dump a server first to get the grants token
- Or place a valid grants.txt in the Grants folder

### Java errors during Lua decompilation
- Install Java Runtime Environment (JRE)
- Ensure `java` is in your PATH
