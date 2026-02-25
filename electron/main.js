import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const configPath = path.join(app.getPath('userData'), 'config.json');

let mainWindow;

// Default storage
const defaultDir = path.join(app.getPath('documents'), 'LiveRunner_Snippets');
let SNIPPETS_DIR = defaultDir;

// Load persisted folder from config
try {
    if (fs.existsSync(configPath)) {
        const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        if (config.currentDir && fs.existsSync(config.currentDir)) {
            SNIPPETS_DIR = config.currentDir;
        }
    }
} catch (e) {
    console.error('Failed to load config', e);
}

const saveConfig = () => {
    try {
        fs.writeFileSync(configPath, JSON.stringify({ currentDir: SNIPPETS_DIR }, null, 2));
    } catch (e) {
        console.error('Failed to save config', e);
    }
};

const ensureDir = (dir) => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
};
ensureDir(SNIPPETS_DIR);

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        webPreferences: {
            preload: path.join(__dirname, 'preload.cjs'),
            contextIsolation: true,
            nodeIntegration: false
        }
    });

    // Load the React app
    // Check if we are in development mode (Vite typically runs on 5173)
    const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production';

    if (isDev) {
        mainWindow.loadURL('http://localhost:5173');
        mainWindow.webContents.openDevTools();
    } else {
        mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
    }
}

app.whenReady().then(() => {
    createWindow();

    app.on('activate', function () {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

app.on('window-all-closed', function () {
    if (process.platform !== 'darwin') app.quit();
});

// --- IPC Handlers (Replacing server.js functionality) ---

ipcMain.handle('get-snippets', async () => {
    try {
        ensureDir(SNIPPETS_DIR);
        const files = fs.readdirSync(SNIPPETS_DIR);
        const snippets = files
            .map(file => {
                const ext = path.extname(file).toLowerCase();
                const filePath = path.join(SNIPPETS_DIR, file);
                const stats = fs.statSync(filePath);

                if (stats.isDirectory()) return null;

                const content = fs.readFileSync(filePath, 'utf8');

                // If it's our metadata JSON
                if (ext === '.json') {
                    try {
                        const parsed = JSON.parse(content);
                        if (parsed.id) return parsed;
                    } catch (e) { /* fall through */ }
                }

                // Infer type
                let type = 'javascript';
                if (ext === '.html') type = 'html';
                else if (ext === '.jsx') type = 'react';
                else if (ext === '.ts') type = 'typescript';
                else if (ext === '.svg') type = 'svg';

                return {
                    id: file,
                    title: file,
                    type: type,
                    code: content,
                    createdAt: stats.birthtime.toISOString()
                };
            })
            .filter(s => s !== null);

        snippets.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        return snippets;
    } catch (error) {
        throw new Error(error.message);
    }
});

ipcMain.handle('save-snippet', async (event, snippet) => {
    try {
        let fileName = `${snippet.id}.json`;
        if (snippet.id.includes('.')) fileName = snippet.id;

        const filePath = path.join(SNIPPETS_DIR, fileName);

        if (snippet.type && fileName.endsWith('.json')) {
            fs.writeFileSync(filePath, JSON.stringify(snippet, null, 2));
        } else {
            fs.writeFileSync(filePath, snippet.code);
        }
        return { success: true, snippet };
    } catch (error) {
        throw new Error(error.message);
    }
});

ipcMain.handle('delete-snippet', async (event, id) => {
    try {
        let filePath = path.join(SNIPPETS_DIR, id);
        if (!fs.existsSync(filePath) && !id.includes('.')) {
            filePath = path.join(SNIPPETS_DIR, `${id}.json`);
        }
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
            return { success: true };
        }
        throw new Error(`File not found: ${id}`);
    } catch (error) {
        throw new Error(error.message);
    }
});

ipcMain.handle('get-config', () => {
    return { currentDir: SNIPPETS_DIR };
});

// Provide a native folder selection dialog
ipcMain.handle('select-folder', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
        properties: ['openDirectory', 'createDirectory']
    });

    if (!result.canceled && result.filePaths.length > 0) {
        SNIPPETS_DIR = result.filePaths[0];
        saveConfig();
        return { success: true, path: SNIPPETS_DIR };
    }
    return { success: false };
});

// For custom folder names entered manually
ipcMain.handle('change-folder', async (event, newPath) => {
    try {
        let absolutePath = path.isAbsolute(newPath) ? newPath : path.resolve(app.getPath('documents'), newPath);
        ensureDir(absolutePath);
        SNIPPETS_DIR = absolutePath;
        saveConfig();
        return { success: true, currentDir: SNIPPETS_DIR };
    } catch (error) {
        throw new Error(error.message);
    }
});

ipcMain.handle('get-unique-id', async (event, { baseName, extension }) => {
    let finalId = baseName + extension;
    let counter = 1;

    while (fs.existsSync(path.join(SNIPPETS_DIR, finalId))) {
        finalId = `${baseName} (${counter})${extension}`;
        counter++;
    }

    return finalId;
});
