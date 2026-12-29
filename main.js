const { app, BrowserWindow, ipcMain } = require('electron');
const os = require('node:os');
const { execFile } = require('node:child_process');
const path = require('node:path');

function runPowerShell(script) {
  return new Promise(resolve => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
      { timeout: 12000, windowsHide: true, maxBuffer: 1024 * 1024 },
      (error, stdout) => resolve(error ? '' : String(stdout || '').trim()));
  });
}
async function nativeInfo() {
  const ps = "$ErrorActionPreference='SilentlyContinue'; $cpu=(Get-CimInstance Win32_Processor | Select-Object -First 1 -ExpandProperty Name); $gpu=(Get-CimInstance Win32_VideoController | Select-Object -ExpandProperty Name) -join '; '; $ram=(Get-CimInstance Win32_PhysicalMemory | Measure-Object -Property Capacity -Sum).Sum; $disks=Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' | ForEach-Object { [PSCustomObject]@{drive=$_.DeviceID; size=[int64]$_.Size; free=[int64]$_.FreeSpace; filesystem=$_.FileSystem} }; $battery=Get-CimInstance Win32_Battery | Select-Object -First 1 Name,EstimatedChargeRemaining,BatteryStatus; [PSCustomObject]@{cpu=$cpu; gpu=$gpu; ramBytes=$ram; disks=@($disks); battery=$battery} | ConvertTo-Json -Depth 4 -Compress";
  let hw = {};
  try {
    const raw = await runPowerShell(ps);
    if (raw) hw = JSON.parse(raw);
  } catch {}
  const cpus = os.cpus();
  const total = os.totalmem();
  const free = os.freemem();
  return {
    platform: os.platform(), release: os.release(), arch: os.arch(),
    hostname: os.hostname(), uptimeSeconds: os.uptime(),
    cpuModel: hw.cpu || cpus[0]?.model || 'Unavailable',
    logicalCores: cpus.length, loadAverage: os.loadavg(),
    ramTotalBytes: hw.ramBytes || total, ramAvailableBytes: free,
    gpu: hw.gpu || 'Windows did not return GPU details',
    disks: Array.isArray(hw.disks) ? hw.disks : (hw.disks ? [hw.disks] : []),
    battery: hw.battery || null,
    collectedAt: new Date().toISOString()
  };
}
ipcMain.handle('checkup:native-info', async () => nativeInfo());

function createWindow() {
  const win = new BrowserWindow({
    width: 1440, height: 960, minWidth: 900, minHeight: 650,
    backgroundColor: '#080e1b',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: true
    }
  });
  win.loadFile(path.join(__dirname, 'index.html'));
}
app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
