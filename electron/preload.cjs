const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    getSnippets: () => ipcRenderer.invoke('get-snippets'),
    saveSnippet: (snippet) => ipcRenderer.invoke('save-snippet', snippet),
    deleteSnippet: (id) => ipcRenderer.invoke('delete-snippet', id),
    getConfig: () => ipcRenderer.invoke('get-config'),
    selectFolder: () => ipcRenderer.invoke('select-folder'),
    getFolders: () => ipcRenderer.invoke('get-folders'),
    changeFolder: (newPath) => ipcRenderer.invoke('change-folder', newPath),
    getUniqueId: (options) => ipcRenderer.invoke('get-unique-id', options)
});
