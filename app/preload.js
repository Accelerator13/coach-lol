// Ponte segura entre a janela e o processo principal.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("coach", {
  obterEstado: () => ipcRenderer.invoke("obterEstado"),
  salvarConfig: (cfg) => ipcRenderer.invoke("salvarConfig", cfg),
  testarVoz: () => ipcRenderer.invoke("testarVoz"),
  simular: () => ipcRenderer.invoke("simular"),
  simularSelecao: () => ipcRenderer.invoke("simularSelecao"),
  limparHistorico: () => ipcRenderer.invoke("limparHistorico"),
  abrirPortalRiot: () => ipcRenderer.invoke("abrirPortalRiot"),
  abrirPastaDados: () => ipcRenderer.invoke("abrirPastaDados"),
  aoReceber: (fn) => {
    const ouvinte = (_e, msg) => fn(msg);
    ipcRenderer.on("coach", ouvinte);
    return () => ipcRenderer.removeListener("coach", ouvinte);
  },
});
