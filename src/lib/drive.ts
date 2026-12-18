import { BACKUP_FILE_NAME } from './constants';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD = 'https://www.googleapis.com/upload/drive/v3';

export interface DriveFileInfo {
  id: string;
  name: string;
  modifiedTime: string;
  size?: string;
}

function driveError(status: number, body: string): Error {
  if (status === 401) {
    return new Error('La sesión de Google expiró. Vuelve a conectar tu cuenta.');
  }
  let detail = '';
  try {
    const parsed = JSON.parse(body) as { error?: { message?: string } };
    detail = parsed.error?.message ?? '';
  } catch {
    detail = body.slice(0, 160);
  }
  if (status === 403) {
    return new Error(
      `Google Drive rechazó la operación. Verifica que la API de Google Drive esté habilitada y que tu correo sea usuario de prueba. ${detail}`,
    );
  }
  return new Error(`Error de Google Drive (${status}): ${detail || 'intenta de nuevo'}`);
}

export async function findBackupFile(accessToken: string): Promise<DriveFileInfo | null> {
  const q = encodeURIComponent(`name = '${BACKUP_FILE_NAME}' and trashed = false`);
  const url = `${DRIVE_API}/files?q=${q}&spaces=drive&pageSize=10&orderBy=modifiedTime%20desc&fields=files(id,name,modifiedTime,size)`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!res.ok) throw driveError(res.status, await res.text());
  const json = (await res.json()) as { files?: DriveFileInfo[] };
  const files = json.files ?? [];
  return files.length ? files[0] : null;
}

/** Sube (crea o actualiza) el respaldo JSON en Google Drive. */
export async function uploadBackupFile(
  accessToken: string,
  jsonContent: string,
): Promise<DriveFileInfo> {
  const existing = await findBackupFile(accessToken);
  const boundary = `cobrapro_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const metadata = {
    name: BACKUP_FILE_NAME,
    mimeType: 'application/json',
    description: 'Respaldo de Cobra Pro (clientes, créditos, pagos, rutas, fotos y acceso)',
    appProperties: { app: 'CobraPro' },
  };
  const body = new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
    JSON.stringify(metadata),
    `\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n`,
    jsonContent,
    `\r\n--${boundary}--`,
  ]);

  const url = existing
    ? `${DRIVE_UPLOAD}/files/${existing.id}?uploadType=multipart&fields=id,name,modifiedTime,size`
    : `${DRIVE_UPLOAD}/files?uploadType=multipart&fields=id,name,modifiedTime,size`;

  const res = await fetch(url, {
    method: existing ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });
  if (!res.ok) throw driveError(res.status, await res.text());
  return (await res.json()) as DriveFileInfo;
}

/** Descarga el contenido del respaldo más reciente en Google Drive. */
export async function downloadBackupFile(
  accessToken: string,
): Promise<{ file: DriveFileInfo; content: string }> {
  const file = await findBackupFile(accessToken);
  if (!file) {
    throw new Error(
      'No se encontró ningún respaldo en Google Drive. Primero respalda datos desde Ajustes.',
    );
  }
  const res = await fetch(`${DRIVE_API}/files/${file.id}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw driveError(res.status, await res.text());
  const content = await res.text();
  return { file, content };
}
