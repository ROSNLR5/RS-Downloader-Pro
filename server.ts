import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { exec, spawn } from 'child_process';
import fs from 'fs';
import {
  analyzePlaylistResilient,
  analyzeUrlResilient,
  checkDependency,
  downloadJobManager,
  getAllCookiePaths,
  getCookiesPath,
  getDefaultDownloadDir,
  getFfmpegPath,
  getNodeRuntimePath,
  getWritableCookiesTargetPath,
  getYtDlpPath,
  JobProgressUpdate,
  StartJobPayload,
} from './server/downloadEngine';

process.env.DOTENV_CONFIG_QUIET = 'true';
dotenv.config();
console.log('BY ROSN-LR5 / Ing. Rosmer Santaella');

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '2mb' }));

function isValidHttpUrl(value: unknown): value is string {
  if (!value || typeof value !== 'string') return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

// ----------------------------------------------------------------------------
// 1. Diagnostics & Runtime Verification (FFmpeg, yt-dlp, Node.js JS runtime)
// ----------------------------------------------------------------------------
app.get('/api/diagnostics', async (_req, res) => {
  try {
    const ytdlpPath = getYtDlpPath();
    const ffmpegPath = getFfmpegPath();
    const nodePath = getNodeRuntimePath();

    const [ytdlpRes, ffmpegRes, nodeRes] = await Promise.all([
      checkDependency(ytdlpPath, 'yt-dlp'),
      checkDependency(ffmpegPath, 'ffmpeg'),
      nodePath
        ? checkDependency(nodePath, 'Node.js')
        : Promise.resolve({
            available: false,
            path: 'node',
            version: null,
            message: 'No se detectó un runtime JS (Node.js) para descifrado avanzado de YouTube.',
          }),
    ]);

    res.json({
      ffmpeg: {
        name: 'FFmpeg Multiplexor',
        available: ffmpegRes.available,
        path: ffmpegRes.path,
        version: ffmpegRes.version,
        status: ffmpegRes.available ? 'ok' : 'warning',
        message: ffmpegRes.available
          ? `FFmpeg operativo (${ffmpegRes.version}). Fusión HD, recorte, formato 9:16 y metadatos activos.`
          : 'FFmpeg no encontrado. Las resoluciones HD sin pista de audio integrada podrían fallar.',
      },
      ytdlp: {
        name: 'Motor yt-dlp',
        available: ytdlpRes.available,
        path: ytdlpRes.path,
        version: ytdlpRes.version,
        status: ytdlpRes.available ? 'ok' : 'missing',
        message: ytdlpRes.available
          ? `Motor yt-dlp operativo (${ytdlpRes.version}) con cascada adaptativa y descargas multihilo.`
          : 'Motor yt-dlp no encontrado en el sistema ni en bin/yt-dlp.',
      },
      jsRuntime: {
        name: 'Runtime JS (Node.js)',
        available: nodeRes.available,
        path: nodeRes.path,
        version: nodeRes.version,
        status: nodeRes.available ? 'ok' : 'warning',
        message: nodeRes.available
          ? `Node.js activo (${nodeRes.version}) para resolver firmas y desafíos de YouTube.`
          : nodeRes.message,
      },
      platform: process.platform,
      arch: process.arch,
      nodeVersion: process.version,
      defaultDownloadDir: getDefaultDownloadDir(),
      isFfmpegMergingSupported: ffmpegRes.available,
      checkedAt: Date.now(),
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error ejecutando diagnóstico: ' + err.message });
  }
});

app.post('/api/diagnostics/test', async (_req, res) => {
  try {
    const ytdlpPath = getYtDlpPath();
    const ffmpegPath = getFfmpegPath();
    const nodePath = getNodeRuntimePath();

    const [ytdlpRes, ffmpegRes, nodeRes] = await Promise.all([
      checkDependency(ytdlpPath, 'yt-dlp'),
      checkDependency(ffmpegPath, 'ffmpeg'),
      nodePath
        ? checkDependency(nodePath, 'Node.js')
        : Promise.resolve({ available: false, path: 'node', version: null, message: '' }),
    ]);

    res.json({
      success: ytdlpRes.available && ffmpegRes.available,
      ffmpegOk: ffmpegRes.available,
      ytdlpOk: ytdlpRes.available,
      jsRuntimeOk: nodeRes.available,
      summary:
        ffmpegRes.available && ytdlpRes.available && nodeRes.available
          ? 'Diagnóstico exitoso: yt-dlp, FFmpeg y Node.js JS Runtime están listos para extracción y descargas Turbo.'
          : ffmpegRes.available && ytdlpRes.available
            ? 'Motor de descarga y FFmpeg listos (Node.js runtime externo no detectado).'
            : 'Advertencia: Falta alguna dependencia crítica en el panel de diagnóstico.',
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ----------------------------------------------------------------------------
// 2. Cookies Management API
// ----------------------------------------------------------------------------
app.get('/api/cookies', (_req, res) => {
  const cookiesPath = getCookiesPath();
  if (cookiesPath && fs.existsSync(cookiesPath)) {
    const stat = fs.statSync(cookiesPath);
    res.json({
      hasCookies: true,
      size: stat.size,
      path: cookiesPath,
      message: 'Archivo cookies.txt cargado y activo para yt-dlp.',
    });
  } else {
    res.json({
      hasCookies: false,
      size: 0,
      path: null,
      message: 'No hay archivo cookies.txt cargado actualmente.',
    });
  }
});

app.post('/api/cookies', (req, res) => {
  try {
    const { content } = req.body;
    if (!content || typeof content !== 'string' || content.trim().length === 0) {
      return res.status(400).json({ error: 'El contenido de las cookies no puede estar vacío.' });
    }
    const targetPath = getWritableCookiesTargetPath();
    fs.writeFileSync(targetPath, content.trim(), 'utf8');
    res.json({
      success: true,
      hasCookies: true,
      path: targetPath,
      message: 'Archivo cookies.txt guardado exitosamente. Ahora yt-dlp utilizará estas cookies.',
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al guardar archivo de cookies: ' + err.message });
  }
});

app.delete('/api/cookies', (_req, res) => {
  try {
    for (const p of getAllCookiePaths()) {
      try {
        if (fs.existsSync(p)) fs.unlinkSync(p);
      } catch (_) {}
    }
    res.json({
      success: true,
      hasCookies: false,
      message: 'Archivo cookies.txt eliminado correctamente.',
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Error al eliminar cookies: ' + err.message });
  }
});

// ----------------------------------------------------------------------------
// 3. Resilient Link & Playlist Analysis
// ----------------------------------------------------------------------------
app.post('/api/analyze-link', async (req, res) => {
  try {
    const { url, cookiesFromBrowser } = req.body || {};
    if (!isValidHttpUrl(url)) {
      return res.status(400).json({ error: 'La URL proporcionada no es válida.' });
    }
    const metadata = await analyzeUrlResilient(url.trim(), cookiesFromBrowser);
    res.json(metadata);
  } catch (error: any) {
    res.status(500).json({
      error: 'Error al analizar la URL: ' + (error?.message || 'Error desconocido'),
    });
  }
});

app.post('/api/analyze-playlist', async (req, res) => {
  try {
    const { url, cookiesFromBrowser } = req.body || {};
    if (!isValidHttpUrl(url)) {
      return res.status(400).json({ error: 'La URL de lista no es válida.' });
    }
    const playlist = await analyzePlaylistResilient(url.trim(), cookiesFromBrowser);
    res.json(playlist);
  } catch (error: any) {
    res.status(500).json({
      error: 'No se pudo analizar la lista de reproducción: ' + (error?.message || 'Verifica que sea pública.'),
    });
  }
});

// ----------------------------------------------------------------------------
// 4. Real-Time Download Queue, SSE Telemetry & File Delivery
// ----------------------------------------------------------------------------
app.post('/api/downloads/start', (req, res) => {
  try {
    const payload = req.body as StartJobPayload;
    if (!payload || !isValidHttpUrl(payload.url)) {
      return res.status(400).json({ error: 'URL inválida para iniciar la descarga.' });
    }
    const snapshot = downloadJobManager.startJob(payload);
    res.json({ success: true, job: snapshot });
  } catch (err: any) {
    res.status(500).json({ error: 'No se pudo iniciar la tarea de descarga: ' + err.message });
  }
});

app.get('/api/downloads/status', (_req, res) => {
  res.json({ jobs: downloadJobManager.getAllSnapshots() });
});

app.get('/api/downloads/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  // Send initial state snapshot
  const initPayload = JSON.stringify({
    type: 'init',
    jobs: downloadJobManager.getAllSnapshots(),
  });
  res.write(`data: ${initPayload}\n\n`);

  const onUpdate = (snapshot: JobProgressUpdate) => {
    try {
      res.write(`data: ${JSON.stringify({ type: 'update', job: snapshot })}\n\n`);
    } catch (_) {}
  };

  downloadJobManager.on('update', onUpdate);

  const heartbeat = setInterval(() => {
    try {
      res.write(': keepalive\n\n');
    } catch (_) {}
  }, 20000);

  req.on('close', () => {
    clearInterval(heartbeat);
    downloadJobManager.off('update', onUpdate);
  });
});

app.post('/api/downloads/pause-all', (_req, res) => {
  const paused = downloadJobManager.pauseAll();
  res.json({ success: true, paused });
});

app.post('/api/downloads/resume-all', (_req, res) => {
  const resumed = downloadJobManager.resumeAll();
  res.json({ success: true, resumed });
});

app.post('/api/downloads/:id/pause', (req, res) => {
  const ok = downloadJobManager.pauseJob(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Tarea no encontrada.' });
  res.json({ success: true });
});

app.post('/api/downloads/:id/resume', (req, res) => {
  const ok = downloadJobManager.resumeJob(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Tarea no encontrada.' });
  res.json({ success: true });
});

app.post('/api/downloads/:id/retry', (req, res) => {
  const ok = downloadJobManager.retryJob(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Tarea no encontrada.' });
  res.json({ success: true });
});

app.post('/api/downloads/:id/force-start', (req, res) => {
  const ok = downloadJobManager.forceStartJob(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Tarea no encontrada.' });
  res.json({ success: true });
});

app.delete('/api/downloads/:id', (req, res) => {
  const ok = downloadJobManager.removeJob(req.params.id);
  res.json({ success: ok });
});

app.get('/api/downloads/:id/file', (req, res) => {
  const fileInfo = downloadJobManager.getJobFile(req.params.id);
  if (!fileInfo) {
    return res.status(404).json({ error: 'El archivo aún no está disponible o fue limpiado.' });
  }
  const encodedName = encodeURIComponent(fileInfo.filename);
  const stat = fs.statSync(fileInfo.path);
  res.setHeader('Content-Length', stat.size);
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="download${path.extname(fileInfo.filename)}"; filename*=UTF-8''${encodedName}`
  );
  const stream = fs.createReadStream(fileInfo.path);
  stream.pipe(res);
});

// ----------------------------------------------------------------------------
// 5. Native OS Folder Selection & Explorer Reveal
// ----------------------------------------------------------------------------
app.get('/api/select-folder', (_req, res) => {
  if (process.platform === 'win32') {
    const psScript = `
      $app = New-Object -ComObject Shell.Application
      $folder = $app.BrowseForFolder(0, "Selecciona la carpeta de descargas", 0, 0)
      if ($folder) {
          $folder.Self.Path
      } else {
          "CANCELLED"
      }
    `;
    const psPath = process.env.SystemRoot
      ? `${process.env.SystemRoot}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`
      : 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe';
    const child = spawn(psPath, ['-STA', '-NoProfile', '-Command', psScript]);
    let output = '';
    let hasResponded = false;

    child.on('error', (err) => {
      console.error('Failed to start powershell:', err);
      if (!hasResponded) {
        hasResponded = true;
        res.json({ success: false, error: 'Powershell no encontrado' });
      }
    });

    child.stdout.on('data', (data) => (output += data.toString()));
    child.on('close', () => {
      if (hasResponded) return;
      hasResponded = true;
      const finalPath = output.trim();
      if (finalPath === 'CANCELLED' || !finalPath) {
        res.json({ success: false });
      } else {
        res.json({ success: true, path: finalPath });
      }
    });
  } else {
    res.status(400).json({ error: 'Solo soportado nativamente en Windows' });
  }
});

app.post('/api/open-file', (req, res) => {
  const { filePath } = req.body || {};
  if (!filePath || typeof filePath !== 'string' || !fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Archivo no encontrado en el equipo.' });
  }

  if (process.platform === 'win32') {
    exec(`start "" "${filePath}"`, (err) => {
      if (err) {
        return res.status(500).json({ error: 'No se pudo abrir el archivo.' });
      }
      res.json({ success: true });
    });
  } else if (process.platform === 'darwin') {
    exec(`open "${filePath}"`);
    res.json({ success: true });
  } else {
    exec(`xdg-open "${filePath}"`);
    res.json({ success: true });
  }
});

app.post('/api/open-folder', (req, res) => {
  const { path: folderPath, filePath } = req.body || {};
  const target = filePath || folderPath;
  if (!target) {
    return res.status(400).json({ error: 'Path remains unset.' });
  }

  if (process.platform === 'win32') {
    const explorerPath = process.env.SystemRoot
      ? `${process.env.SystemRoot}\\explorer.exe`
      : 'C:\\Windows\\explorer.exe';
    const cmd =
      filePath && fs.existsSync(filePath)
        ? `"${explorerPath}" /select,"${filePath}"`
        : `"${explorerPath}" "${folderPath || path.dirname(target)}"`;

    exec(cmd, (err) => {
      if (err) {
        console.error('Error opening folder:', err);
        return res.status(500).json({ error: 'Failed to open folder' });
      }
      res.json({ success: true });
    });
  } else if (process.platform === 'darwin') {
    exec(filePath ? `open -R "${filePath}"` : `open "${folderPath}"`);
    res.json({ success: true });
  } else {
    exec(`xdg-open "${folderPath || path.dirname(target)}"`);
    res.json({ success: true });
  }
});

// ----------------------------------------------------------------------------
// 6. Vite Middleware (Dev) or Static Assets (Prod / Electron)
// ----------------------------------------------------------------------------
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    let distPath = path.join(process.cwd(), 'dist');

    if ((process as any).resourcesPath) {
      const electronDist = path.join((process as any).resourcesPath, 'dist');
      if (fs.existsSync(electronDist)) {
        distPath = electronDist;
      }
    } else {
      const pkgBackDist = path.join(process.cwd(), 'resources', 'dist');
      if (fs.existsSync(pkgBackDist)) {
        distPath = pkgBackDist;
      }
    }

    console.log(`Production static files root resolved to: ${distPath}`);

    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server is running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
