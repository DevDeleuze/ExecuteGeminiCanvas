import React, { useState, useEffect, useMemo, useCallback, useRef, useContext } from 'react';
import {
  Plus,
  Trash2,
  Edit3,
  Play,
  Save,
  X,
  Code2,
  Layers,
  Search,
  ChevronRight,
  MoreVertical,
  Layout,
  Maximize2,
  Minimize2,
  Check,
  Terminal,
  Settings,
  Eye,
  EyeOff,
  Files,
  RefreshCw
} from 'lucide-react';
import { LiveProvider, LiveEditor, LiveError, LivePreview } from 'react-live';
import * as LucideIcons from 'lucide-react';


const DEFAULT_REACT_CODE = `function Preview() {
  return (
    <div className="p-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl shadow-2xl text-white transform hover:scale-105 transition-all duration-300">
      <h1 className="text-4xl font-bold mb-4 flex items-center gap-3">
        <span className="p-2 bg-white/20 rounded-lg">✨</span>
        Hello React!
      </h1>
      <p className="text-lg text-indigo-100 mb-6">
        This is a live code snippet running with Tailwind CSS and React.
      </p>
      <button 
        onClick={() => alert('Clicked!')}
        className="px-6 py-2 bg-white text-indigo-600 font-semibold rounded-full hover:bg-indigo-50 transition-colors shadow-lg"
      >
        Click Me
      </button>
    </div>
  );
}

render(<Preview />);`;

const DEFAULT_HTML_CODE = `<!DOCTYPE html>
<html>
<head>
    <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-900 text-white flex items-center justify-center min-h-screen">
    <div class="text-center p-12 bg-slate-800 rounded-3xl border border-slate-700 shadow-2xl">
        <h1 class="text-5xl font-black mb-4 bg-gradient-to-r from-blue-400 to-emerald-400 bg-clip-text text-transparent">
            Pure HTML Mode
        </h1>
        <p class="text-slate-400 text-xl">Edit this HTML to see live updates!</p>
    </div>
</body>
</html>`;

const DEFAULT_JS_CODE = `// Pure JavaScript + Canvas Example
const canvas = document.createElement('canvas');
canvas.width = 400;
canvas.height = 400;
document.body.appendChild(canvas);
document.body.style.background = '#0f172a';
document.body.style.display = 'flex';
document.body.style.alignItems = 'center';
document.body.style.justifyContent = 'center';
document.body.style.height = '100vh';

const ctx = canvas.getContext('2d');
let angle = 0;

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(200, 200);
  ctx.rotate(angle);
  ctx.fillStyle = '#6366f1';
  ctx.fillRect(-50, -50, 100, 100);
  ctx.restore();
  angle += 0.02;
  requestAnimationFrame(draw);
}
draw();`;

const DEFAULT_THREE_CODE = `<!DOCTYPE html>
<html>
<head>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.min.js"></script>
    <style>body { margin: 0; overflow: hidden; background: #000; }</style>
</head>
<body>
<script>
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    document.body.appendChild(renderer.domElement);

    const geometry = new THREE.TorusKnotGeometry(10, 3, 100, 16);
    const material = new THREE.MeshNormalMaterial();
    const torusKnot = new THREE.Mesh(geometry, material);
    scene.add(torusKnot);

    camera.position.z = 30;

    function animate() {
        requestAnimationFrame(animate);
        torusKnot.rotation.x += 0.01;
        torusKnot.rotation.y += 0.01;
        renderer.render(scene, camera);
    }
    animate();
</script>
</body>
</html>`;


const App = () => {
  const [snippets, setSnippets] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [isCreating, setIsCreating] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [viewMode, setViewMode] = useState('preview'); // 'preview' or 'editor'
  const [currentFolder, setCurrentFolder] = useState('snippets');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  useEffect(() => {
    const loadScripts = async () => {
      try {
        if (!window.THREE) {
          const threeScript = document.createElement('script');
          threeScript.src = "https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.min.js";
          document.head.appendChild(threeScript);
        }
      } catch (e) { console.error("Script load fail", e); }
    };
    loadScripts();
    fetchConfig();
    fetchSnippets();
  }, []);


  const fetchSnippets = async () => {
    try {
      const data = await window.electronAPI.getSnippets();
      setSnippets(data);
      if (data.length === 0) setIsCreating(true);
      setIsLoading(false);
    } catch (error) {
      console.error('Failed to fetch snippets:', error);
      setIsLoading(false);
    }
  };

  const fetchConfig = async () => {
    try {
      const data = await window.electronAPI.getConfig();
      setCurrentFolder(data.currentDir);
    } catch (e) { console.error(e); }
  };

  const changeFolder = async (folderPath) => {
    try {
      const result = await window.electronAPI.changeFolder(folderPath);
      if (result.success) {
        setCurrentFolder(folderPath);
        fetchSnippets();
      }
    } catch (e) { console.error(e); }
  };

  const handleSelectFolder = async () => {
    try {
      const result = await window.electronAPI.selectFolder();
      if (result.success) {
        setCurrentFolder(result.path);
        fetchSnippets();
      }
    } catch (e) { console.error(e); }
  };

  const detectType = (code) => {
    const lower = code.toLowerCase();

    // 2. Three.js - Check for HTML style Three.js (Must check before React to avoid tag confusion)
    if ((code.includes('THREE.') || code.includes('three.js')) && lower.includes('<script')) return 'threejs';

    // 3. Logic-heavy (React, TS)
    if (code.includes('import React') || code.includes('useState') || code.includes('useEffect') || code.includes('render(')) return 'react';
    if (code.includes('import ') || code.includes('export default')) {
      if (code.includes('interface ') || code.includes('type ') || code.includes(': ')) return 'typescript';
      return 'react';
    }
    if (code.includes('interface ') || code.includes('type ')) return 'typescript';

    // More specific React tag detection (PascalCase tags)
    if (code.includes('className') || /<[A-Z][a-zA-Z0-9]*\s*\/?>/.test(code) || /<[A-Z][a-zA-Z0-9]*\s+/.test(code)) return 'react';

    // 4. Standalone Formats
    if (lower.includes('<html') || lower.includes('<!doctype')) return 'html';
    if (lower.includes('<svg')) return 'svg';

    return 'javascript';
  };

  const addSnippet = async (title, initialCode = '') => {
    const type = detectType(initialCode || DEFAULT_REACT_CODE);
    let extension = '.json';
    if (type === 'html' || type === 'threejs') extension = '.html';
    else if (type === 'javascript') extension = '.js';
    else if (type === 'svg') extension = '.svg';
    else if (type === 'typescript') extension = '.ts';

    // Propose a base name
    const baseName = (title || 'Untitled').trim().replace(/[\\/:*?"<>|]/g, '_');

    try {
      // Ask main process for a unique ID/Filename
      const uniqueId = await window.electronAPI.getUniqueId({ baseName, extension });

      const newSnippetData = {
        id: uniqueId,
        title: title || 'Untitled',
        type: type,
        code: initialCode || DEFAULT_REACT_CODE,
        createdAt: new Date().toISOString()
      };

      const response = await window.electronAPI.saveSnippet(newSnippetData);
      if (response.success) {
        const localSnippet = { ...newSnippetData, isNew: true };
        setSnippets([localSnippet, ...snippets]);
        setActiveId(localSnippet.id);
        setIsCreating(false);
        setViewMode('preview');
      }
    } catch (error) {
      console.error(error);
      alert('Failed to save');
    }
  };

  const updateSnippet = async (id, updates) => {
    const currentSnippet = snippets.find(s => s.id === id);
    if (!currentSnippet) return;

    let newId = id;
    let oldId = null;

    // If title changed, we might want to rename the file (if it wasn't a manual file type)
    if (updates.title && updates.title !== currentSnippet.title && (id.endsWith('.json') || id === currentSnippet.title)) {
      const extension = id.includes('.') ? id.slice(id.lastIndexOf('.')) : '.json';
      const baseName = updates.title.trim().replace(/[\\/:*?"<>|]/g, '_');
      newId = await window.electronAPI.getUniqueId({ baseName, extension });
      oldId = id;
    }

    const updatedSnippet = { ...currentSnippet, ...updates, id: newId };
    const updatedSnippets = snippets.map(s => s.id === id ? updatedSnippet : s);

    setSnippets(updatedSnippets);
    if (oldId) setActiveId(newId);

    try {
      const response = await window.electronAPI.saveSnippet(updatedSnippet);
      if (!response.success) throw new Error('Update failed');

      if (oldId) {
        await window.electronAPI.deleteSnippet(oldId);
      }
    } catch (error) {
      console.error('Failed to update snippet file:', error);
    }
  };

  const deleteSnippet = async (id, e) => {
    e.stopPropagation();
    if (window.confirm('Are you sure you want to delete this snippet file?')) {
      try {
        const response = await window.electronAPI.deleteSnippet(id);
        if (!response.success) throw new Error('Delete failed');
        setSnippets(snippets.filter(s => s.id !== id));
        if (activeId === id) setActiveId(null);
      } catch (error) {
        alert('파일을 삭제하는 데 실패했습니다.');
      }
    }
  };

  const activeSnippet = snippets.find(s => s.id === activeId);

  const filteredSnippets = snippets.filter(s =>
    s.title.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (isLoading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-[#0f172a] text-indigo-400">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <p className="font-medium animate-pulse">Loading Snippets...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-[#0f172a] text-slate-200 overflow-hidden font-sans">
      {/* Sidebar */}
      <div className="w-80 border-r border-slate-800 flex flex-col bg-slate-900/50 backdrop-blur-xl">
        <div className="p-6 border-b border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-xl font-bold flex items-center gap-2 text-indigo-400">
              <Code2 className="w-6 h-6" />
              GeminiCanvas
            </h1>
            <div className="flex gap-2">
              <button
                onClick={() => setIsSettingsOpen(!isSettingsOpen)}
                className={`p-2 rounded-lg transition-all ${isSettingsOpen ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}
                title="Folder Settings"
              >
                <Layers className="w-5 h-5" />
              </button>
              <button
                onClick={() => setIsCreating(true)}
                className="p-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-all hover:scale-105 active:scale-95 shadow-lg shadow-indigo-500/20"
                title="New Snippet"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
          </div>

          {isSettingsOpen && (
            <div className="mb-4 p-4 bg-slate-800/80 rounded-xl border border-slate-700 animate-in slide-in-from-top-2 duration-300">
              <div className="flex items-center justify-between mb-3">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Workspace Folder</label>
                <button onClick={() => setIsSettingsOpen(false)} className="text-slate-500 hover:text-white"><X className="w-3 h-3" /></button>
              </div>

              <div className="space-y-3">
                <div>
                  <p className="text-[10px] text-slate-400 mb-1.5 px-1 break-all bg-slate-900/50 p-2 rounded-lg border border-slate-700/50" title={currentFolder}>
                    {currentFolder}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-700 flex flex-col gap-2">
                  <button
                    onClick={handleSelectFolder}
                    className="w-full flex items-center justify-center gap-2 py-2 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 text-[10px] font-bold uppercase rounded-lg transition-all border border-indigo-500/30"
                  >
                    <Files className="w-3 h-3" /> Select Local Folder
                  </button>
                  <button
                    onClick={fetchSnippets}
                    className="w-full flex items-center justify-center gap-2 py-2 bg-slate-700/50 hover:bg-slate-700 text-slate-300 text-[10px] font-bold uppercase rounded-lg transition-all border border-slate-600/30"
                  >
                    <RefreshCw className="w-3 h-3" /> Refresh Folder
                  </button>
                  <p className="mt-1 text-[9px] text-slate-500 leading-tight">
                    Choose a folder on your computer to save and load snippets from.
                  </p>
                </div>
              </div>
            </div>
          )}


          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Search snippets..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-800/50 border border-slate-700 rounded-lg py-2 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all shadow-inner"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2 custom-scrollbar">
          {filteredSnippets.length === 0 ? (
            <div className="text-center py-10 text-slate-500">
              <p className="text-sm">No snippets found</p>
            </div>
          ) : (
            filteredSnippets.map(snippet => (
              <div
                key={snippet.id}
                onClick={() => {
                  // Explicitly clear isNew flag for existing snippets
                  const updatedSnippet = { ...snippet, isNew: false };
                  // Update the local state to reflect this specific instance's flags
                  setSnippets(prev => prev.map(s => s.id === snippet.id ? updatedSnippet : s));
                  setActiveId(snippet.id);
                  setIsCreating(false);
                  setViewMode('preview');
                }}
                className={`group cursor-pointer p-4 rounded-xl border transition-all duration-200 ${activeId === snippet.id
                  ? 'bg-indigo-600/10 border-indigo-500 shadow-lg shadow-indigo-500/10'
                  : 'bg-slate-800/30 border-slate-700/50 hover:bg-slate-800/80 hover:border-slate-600'
                  }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <h3 className={`font-medium truncate mb-1 ${activeId === snippet.id ? 'text-indigo-400' : ''}`}>
                      <span className="mr-2 text-[10px] px-1.5 py-0.5 bg-slate-700 text-slate-300 rounded uppercase font-bold">
                        {snippet.type || 'react'}
                      </span>
                      {snippet.title}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {new Date(snippet.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    onClick={(e) => deleteSnippet(snippet.id, e)}
                    className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-500/20 hover:text-red-400 rounded transition-all text-slate-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col relative overflow-hidden">
        {isCreating ? (
          <CreateModal onAdd={addSnippet} onCancel={() => setIsCreating(false)} />
        ) : activeSnippet ? (
          <EditorView
            snippet={activeSnippet}
            onUpdate={(code) => updateSnippet(activeSnippet.id, { code })}
            onRename={(title) => updateSnippet(activeSnippet.id, { title })}
            viewMode={viewMode}
            setViewMode={setViewMode}
          />
        ) : (
          <div className="flex-1 flex items-center justify-center bg-slate-900/20">
            <div className="text-center max-w-md p-8">
              <div className="w-16 h-16 bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-xl">
                <Layout className="w-8 h-8 text-slate-400" />
              </div>
              <h2 className="text-2xl font-bold mb-3 text-slate-300">Select or Create a Snippet</h2>
              <p className="text-slate-500 mb-8">
                Choose a snippet from the sidebar or click the plus button to start coding something amazing.
              </p>
              <button
                onClick={() => setIsCreating(true)}
                className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl transition-all hover:scale-105 active:scale-95 shadow-xl shadow-indigo-500/20"
              >
                <Plus className="w-5 h-5" />
                Add New Code
              </button>
            </div>
          </div>
        )}
      </div>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #334155; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #475569; }
        .prism-code { border-radius: 12px; font-family: 'Fira Code', monospace !important; font-size: 14px !important; outline: none !important; }
      `}</style>
    </div>
  );
};

const CreateModal = ({ onAdd, onCancel }) => {
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    onAdd(title, code);
  };

  return (
    <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-sm z-50 flex items-center justify-center p-6">
      <div className="bg-slate-800 border border-slate-700 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300">
        <div className="p-8">
          <div className="w-12 h-12 bg-indigo-600/20 rounded-xl flex items-center justify-center mb-6">
            <Plus className="w-6 h-6 text-indigo-400" />
          </div>
          <h2 className="text-2xl font-bold mb-2">Create New Snippet</h2>
          <p className="text-slate-400 mb-8 text-sm">Paste your code below. Language will be detected automatically.</p>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-2">Title</label>
              <input autoFocus type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Project Title" className="w-full bg-slate-900 border border-slate-700 rounded-xl py-3 px-4 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500" required />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-400 mb-2">Code Content</label>
              <textarea
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Paste your code here (React, Python, HTML, JS, SVG, Three.js...)"
                className="w-full h-48 bg-slate-900 border border-slate-700 rounded-xl py-3 px-4 text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                required
              />
            </div>

            <div className="flex gap-4">
              <button type="button" onClick={onCancel} className="flex-1 px-6 py-3 bg-slate-700 hover:bg-slate-600 text-slate-200 font-semibold rounded-xl transition-colors">Cancel</button>
              <button type="submit" className="flex-1 px-8 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl shadow-lg shadow-indigo-600/20 active:scale-95 transition-all">Create Snippet</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

const EditorView = ({ snippet, onUpdate, onRename, viewMode, setViewMode }) => {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleValue, setTitleValue] = useState(snippet.title);

  useEffect(() => {
    setTitleValue(snippet.title);
  }, [snippet.id]);

  // Helper to get the correct iframe content based on snippet type
  const getIframeContent = () => {
    const tailwind = '<script src="https://cdn.tailwindcss.com"></script>';
    const threejs = '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.min.js"></script>';

    if (snippet.type === 'html' || snippet.type === 'threejs') {
      let content = snippet.code;
      // If snippet type is threejs but library is missing from HTML, inject it
      if (snippet.type === 'threejs' && !content.includes('three.js') && !content.includes('three.min.js')) {
        content = content.replace('</head>', `${threejs}</head>`);
        if (!content.includes('</head>')) content = threejs + content;
      }
      return content;
    }
    if (snippet.type === 'svg') {
      return `<!DOCTYPE html><html><body style="margin:0;display:flex;align-items:center;justify-content:center;height:100vh;background:#0f172a;">${snippet.code}</body></html>`;
    }
    if (snippet.type === 'javascript') {
      const needsThree = snippet.code.includes('THREE.') || snippet.code.includes('three.js');
      return `<!DOCTYPE html><html><head>${tailwind}${needsThree ? threejs : ''}</head><body style="margin:0;overflow:hidden;background:#0f172a;"><script>${snippet.code}<\/script></body></html>`;
    }
    return '';
  };

  const iframeContent = getIframeContent();


  const handleRename = () => {
    onRename(titleValue);
    setIsEditingTitle(false);
  };

  const scope = {
    React, useState, useEffect, useMemo, useCallback, useRef, useContext,
    THREE: window.THREE,
    ...LucideIcons
  };

  const transformCode = (code) => {
    try {
      let processed = code;
      processed = processed.replace(/import\s+[\s\S]*?\s+from\s+['"].*?['"];?/g, '');
      let componentName = 'App';
      const exportDefaultMatch = processed.match(/export\s+default\s+(?:function|class)?\s*(\w+)/);
      if (exportDefaultMatch) {
        componentName = exportDefaultMatch[1];
        processed = processed.replace(/export\s+default\s+/, '');
      } else {
        const matches = Array.from(processed.matchAll(/(?:const|function)\s+([A-Z]\w+)\s*(?:=|\()/g));
        if (matches.length > 0) {
          const appMatch = matches.find(m => m[1] === 'App' || m[1] === 'Preview');
          componentName = appMatch ? appMatch[1] : matches[0][1];
        } else {
          const lastCompMatch = Array.from(processed.matchAll(/(?:const|function)\s+(\w+)\s*(?:=|\()/g)).pop();
          if (lastCompMatch) componentName = lastCompMatch[1];
        }
      }
      if (!processed.includes('render(')) processed += `\n\nrender(<${componentName} />);`;
      return processed;
    } catch (e) { return code; }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-950/20">
      <div className="h-14 border-b border-slate-800 flex items-center justify-between px-6 bg-slate-900/40 backdrop-blur-md">
        <div className="flex items-center gap-3">
          {!snippet.isNew && (
            <button
              onClick={() => setViewMode(viewMode === 'preview' ? 'editor' : 'preview')}
              className={`p-2 rounded-lg transition-all ${viewMode === 'editor' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-indigo-400 hover:bg-slate-700'}`}
              title={viewMode === 'preview' ? 'Edit Code' : 'View Preview'}
            >
              {viewMode === 'preview' ? <Edit3 className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          )}

          <div className="w-[1px] h-6 bg-slate-800 mx-1" />

          {isEditingTitle ? (
            <input
              autoFocus
              value={titleValue}
              onChange={(e) => setTitleValue(e.target.value)}
              onBlur={handleRename}
              onKeyDown={(e) => e.key === 'Enter' && handleRename()}
              className="bg-slate-800 border border-indigo-500 rounded px-2 py-0.5 text-slate-200 outline-none"
            />
          ) : (
            <h2 className="font-semibold text-slate-200 cursor-pointer hover:text-indigo-400" onClick={() => setIsEditingTitle(true)}>
              {snippet.title}
            </h2>
          )}
          <span className="text-[10px] text-slate-500 bg-slate-800 px-2 py-0.5 rounded uppercase font-bold">
            {snippet.type}
          </span>
        </div>

        <div className="flex items-center gap-4">
          <button className="flex items-center gap-2 px-3 py-1.5 bg-green-600/10 text-green-400 text-sm font-medium rounded-lg border border-green-500/20">
            <Check className="w-4 h-4" />
            Saved
          </button>
        </div>
      </div>

      <div className="flex-1 flex relative overflow-hidden">
        {/* Preview Area */}
        <div className={`flex-1 flex flex-col transition-all duration-500 ${!snippet.isNew && viewMode === 'editor' ? 'opacity-0 absolute inset-0 pointer-events-none' : 'opacity-100 relative'}`}>
          {(snippet.type === 'react' || snippet.type === 'typescript') ? (
            <LiveProvider key={`live-${snippet.id}`} code={snippet.code} noInline={true} scope={scope} transformCode={transformCode}>
              <div className="w-full h-full flex flex-col bg-[#0f172a]">
                <div className="flex-1 overflow-auto p-8 flex items-center justify-center relative">
                  <LivePreview className="w-full h-fit flex justify-center" />
                  <div className="absolute top-4 right-4 max-w-[80%]">
                    <LiveError className="rounded-lg bg-red-500/10 border border-red-500/60 text-red-500 text-xs p-4 backdrop-blur-md" />
                  </div>
                </div>
              </div>
            </LiveProvider>
          ) : (
            <iframe
              key={snippet.id}
              srcDoc={iframeContent}
              className="w-full h-full bg-slate-950 border-none"
              title="preview"
            />
          )}
        </div>

        {/* Editor Panel (Split view for new snippets, Sliding for existing) */}
        <div className={snippet.isNew
          ? "w-[40%] border-l border-slate-800 bg-slate-900/80 backdrop-blur-xl flex flex-col shadow-2xl"
          : `absolute inset-0 bg-slate-900/40 backdrop-blur-xl transition-all duration-500 z-10 ${viewMode === 'editor' ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0'}`
        }>
          <div className="p-4 border-b border-slate-700 bg-slate-800/80 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2">
              <Code2 className="w-4 h-4" /> {snippet.type} Source Editor
            </span>
            {!snippet.isNew && (
              <button onClick={() => setViewMode('preview')} className="text-slate-400 hover:text-white transition-colors">
                <Minimize2 className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="h-[calc(100%-3.5rem)] overflow-auto">
            {(snippet.type === 'react' || snippet.type === 'typescript') ? (
              <LiveProvider code={snippet.code} noInline={true} scope={scope} transformCode={transformCode}>
                <LiveEditor onChange={(code) => onUpdate(code)} theme={{ plain: { color: '#e2e8f0', backgroundColor: 'transparent' }, styles: [] }} className="font-mono min-h-full p-6 text-sm" />
              </LiveProvider>
            ) : (
              <textarea
                value={snippet.code}
                onChange={(e) => onUpdate(e.target.value)}
                className="w-full h-full bg-transparent p-8 font-mono text-sm text-slate-300 outline-none resize-none"
                spellCheck="false"
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
