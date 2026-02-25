import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3001;
let SNIPPETS_DIR = path.join(__dirname, 'snippets');

// Helper to ensure directory exists
const ensureDir = (dir) => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
};

ensureDir(SNIPPETS_DIR);

app.use(cors());
app.use(bodyParser.json({ limit: '50mb' }));

// Get all snippets (Supports multiple file types)
app.get('/api/snippets', (req, res) => {
    try {
        const files = fs.readdirSync(SNIPPETS_DIR);
        const snippets = files
            .map(file => {
                const ext = path.extname(file).toLowerCase();
                const id = path.basename(file, ext);
                const filePath = path.join(SNIPPETS_DIR, file);
                const stats = fs.statSync(filePath);

                if (stats.isDirectory()) return null;

                const content = fs.readFileSync(filePath, 'utf8');

                // If it's our metadata JSON
                if (ext === '.json') {
                    try {
                        const parsed = JSON.parse(content);
                        if (parsed.id) return parsed;
                    } catch (e) { /* fall through to raw file handling */ }
                }

                // Infer type from extension
                let type = 'javascript';
                if (ext === '.html') type = 'html';
                else if (ext === '.jsx') type = 'react';
                else if (ext === '.jsx') type = 'react';
                else if (ext === '.ts') type = 'typescript';
                else if (ext === '.svg') type = 'svg';
                else if (ext === '.js') type = 'javascript';

                return {
                    id: file, // use filename as ID for raw files
                    title: file,
                    type: type,
                    code: content,
                    createdAt: stats.birthtime.toISOString()
                };
            })
            .filter(s => s !== null);

        snippets.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        res.json(snippets);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Save or Update a snippet
app.post('/api/snippets', (req, res) => {
    try {
        const snippet = req.body;
        if (!snippet.id) {
            return res.status(400).json({ error: 'Snippet ID is required' });
        }

        let fileName = `${snippet.id}.json`;
        // If it's a raw file we opened, try to save back to it
        if (snippet.id.includes('.')) {
            fileName = snippet.id;
        }

        const filePath = path.join(SNIPPETS_DIR, fileName);

        // If it's a snippet object with type, save as full JSON. 
        // Otherwise, if it's a raw file update, save just the code.
        if (snippet.type && fileName.endsWith('.json')) {
            fs.writeFileSync(filePath, JSON.stringify(snippet, null, 2));
        } else {
            fs.writeFileSync(filePath, snippet.code);
        }

        res.json({ success: true, snippet });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Delete a snippet
app.delete('/api/snippets/:id', (req, res) => {
    try {
        const { id } = req.params;
        console.log(`DELETE request received for ID: ${id}`);
        // The ID might be the full filename (e.g., "test.py") or just the ID for a .json
        let filePath = path.join(SNIPPETS_DIR, id);
        console.log(`Target file path: ${filePath}`);

        // If the path doesn't exist as is, try it with .json (for backward compat or metadata)
        if (!fs.existsSync(filePath) && !id.includes('.')) {
            filePath = path.join(SNIPPETS_DIR, `${id}.json`);
        }

        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
            res.json({ success: true });
        } else {
            res.status(404).json({ error: `File not found: ${id}` });
        }
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Config API: Get current directory
app.get('/api/config', (req, res) => {
    res.json({ currentDir: SNIPPETS_DIR, rootDir: __dirname });
});

// Config API: Update directory
app.post('/api/config', (req, res) => {
    try {
        const { newPath } = req.body;
        if (!newPath) return res.status(400).json({ error: 'Path is required' });

        let absolutePath = path.isAbsolute(newPath) ? newPath : path.resolve(newPath);
        ensureDir(absolutePath);
        SNIPPETS_DIR = absolutePath;

        res.json({ success: true, currentDir: SNIPPETS_DIR });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Helper to list folders in the root for selection
app.get('/api/folders', (req, res) => {
    try {
        const items = fs.readdirSync(__dirname, { withFileTypes: true });
        const folders = items
            .filter(item => item.isDirectory() && !item.name.startsWith('.') && item.name !== 'node_modules')
            .map(item => item.name);
        res.json(folders);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.listen(PORT, () => {
    console.log(`Snippet storage server running at http://localhost:${PORT}`);
    console.log(`Snippets are being saved to: ${SNIPPETS_DIR}`);
});
