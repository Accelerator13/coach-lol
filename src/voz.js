// Voz: usa o sintetizador do Windows (SAPI) por um processo do PowerShell
// que fica aberto e vai lendo as frases em fila. Em outros sistemas,
// os avisos só aparecem em texto.
const { spawn } = require("child_process");

class Voz {
  constructor({ ativa = true, velocidade = 1 } = {}, log = console.log) {
    this.proc = null;
    this.log = log;
    this.recentes = new Map(); // evita repetir a mesma frase em poucos segundos
    if (ativa && process.platform === "win32") this.iniciarWindows(velocidade);
    else if (ativa) log("(A voz funciona só no Windows; aqui os avisos aparecem em texto.)");
  }

  iniciarWindows(velocidade) {
    const rate = Math.max(-10, Math.min(10, Math.round(velocidade)));
    const script = [
      "[Console]::InputEncoding = [System.Text.Encoding]::UTF8",
      "Add-Type -AssemblyName System.Speech",
      "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer",
      "$v = $s.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -like 'pt*' } | Select-Object -First 1",
      "if ($v) { $s.SelectVoice($v.VoiceInfo.Name) }",
      `$s.Rate = ${rate}`,
      "while (($l = [Console]::In.ReadLine()) -ne $null) { if ($l.Trim()) { $s.Speak($l) } }",
    ].join("; ");

    try {
      const proc = spawn("powershell", ["-NoProfile", "-NonInteractive", "-Command", script], {
        windowsHide: true,
        stdio: ["pipe", "ignore", "ignore"],
      });
      proc.on("error", () => {
        this.log("(Não consegui abrir a voz do Windows; seguindo só com texto.)");
        this.proc = null;
      });
      proc.on("exit", () => (this.proc = null));
      proc.stdin.on("error", () => (this.proc = null));
      this.proc = proc;
    } catch {
      this.proc = null;
    }
  }

  // Retorna false se a frase foi ignorada por ser repetida.
  falar(texto) {
    if (!texto) return false;
    const agora = Date.now();
    const ultima = this.recentes.get(texto);
    if (ultima && agora - ultima < 4000) return false;
    this.recentes.set(texto, agora);
    if (this.proc) this.proc.stdin.write(texto.replace(/\s+/g, " ") + "\n");
    return true;
  }

  fechar() {
    if (this.proc) {
      this.proc.stdin.end();
      this.proc.kill();
      this.proc = null;
    }
  }
}

module.exports = { Voz };
