import fs from 'node:fs';
import path from 'node:path';

interface GitHubUser {
  login: string;
}

interface GitHubRepo {
  name: string;
  private: boolean;
  default_branch?: string;
}

interface GitHubContentItem {
  name: string;
  type: 'file' | 'dir';
  sha: string;
  content?: string;
  encoding?: string;
}

interface CloudTarget {
  token: string;
  owner: string;
  repo: string;
  branch: string;
}

let cachedTarget: CloudTarget | null = null;
let cloudQueue: Promise<void> = Promise.resolve();
let cloudDisabledReason = '';

function getCloudConfig(): { token: string; repoSpec: string } | null {
  const token = (process.env.GITHUB_DATA_TOKEN || '').trim();
  if (!token) return null;
  const repoSpec = (process.env.GITHUB_DATA_REPO || 'jmv-showroom-data').trim() || 'jmv-showroom-data';
  return { token, repoSpec };
}

async function ghApiJson<T>(
  apiPath: string,
  token: string,
  options: { method?: string; body?: unknown; timeoutMs?: number } = {}
): Promise<{ status: number; data: T | null; errorText: string }> {
  const res = await fetch(`https://api.github.com${apiPath}`, {
    method: options.method || 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'JMV-Jewelers-CloudSync',
      ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(options.timeoutMs ?? 8000),
  });

  const text = await res.text();
  let parsed: T | null = null;
  if (text) {
    try {
      parsed = JSON.parse(text) as T;
    } catch {
      parsed = null;
    }
  }
  if (!res.ok) {
    const msg =
      (parsed && typeof parsed === 'object' && 'message' in parsed && typeof (parsed as { message?: unknown }).message === 'string'
        ? (parsed as { message: string }).message
        : text) || `HTTP ${res.status}`;
    return { status: res.status, data: parsed, errorText: msg };
  }
  return { status: res.status, data: parsed, errorText: '' };
}

async function ghApiRawBuffer(
  apiPath: string,
  token: string,
  timeoutMs = 8000
): Promise<Buffer | null> {
  const res = await fetch(`https://api.github.com${apiPath}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github.raw+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'JMV-Jewelers-CloudSync',
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) return null;
  const arr = await res.arrayBuffer();
  return Buffer.from(arr);
}

async function resolveCloudTarget(): Promise<CloudTarget | null> {
  if (cloudDisabledReason) return null;
  if (cachedTarget) return cachedTarget;

  const cfg = getCloudConfig();
  if (!cfg) return null;

  const parts = cfg.repoSpec.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
  let owner = '';
  let repo = '';

  if (parts.length === 1) {
    repo = parts[0];
    const userRes = await ghApiJson<GitHubUser>('/user', cfg.token);
    if (!userRes.data?.login) {
      cloudDisabledReason = `Could not verify GitHub user for cloud sync: ${userRes.errorText}`;
      console.warn(cloudDisabledReason);
      return null;
    }
    owner = userRes.data.login;
  } else if (parts.length === 2) {
    [owner, repo] = parts;
  } else {
    cloudDisabledReason = 'Invalid GITHUB_DATA_REPO format.';
    console.warn(cloudDisabledReason);
    return null;
  }

  if (!/^[A-Za-z0-9._-]+$/.test(owner) || !/^[A-Za-z0-9._-]+$/.test(repo)) {
    cloudDisabledReason = 'Invalid characters in GITHUB_DATA_REPO.';
    console.warn(cloudDisabledReason);
    return null;
  }

  let repoRes = await ghApiJson<GitHubRepo>(`/repos/${owner}/${repo}`, cfg.token);
  if (repoRes.status === 404) {
    const createRes = await ghApiJson<GitHubRepo>('/user/repos', cfg.token, {
      method: 'POST',
      body: {
        name: repo,
        description: "Private showroom backup data for JAY MAA VAISHNO JEWELER'S",
        private: true,
        auto_init: true,
      },
    });
    if (!createRes.data) {
      cloudDisabledReason = `Could not create private backup repo: ${createRes.errorText}`;
      console.warn(cloudDisabledReason);
      return null;
    }
    repoRes = createRes;
    await new Promise((r) => setTimeout(r, 800));
  }

  if (!repoRes.data) {
    console.warn(`Could not reach GitHub cloud data repo: ${repoRes.errorText}`);
    return null;
  }

  // Security guard: never write private store/auth data to a public GitHub repo
  if (!repoRes.data.private) {
    cloudDisabledReason = `Refusing to sync store data to public repo "${owner}/${repo}". Please use a private repository.`;
    console.error(cloudDisabledReason);
    return null;
  }

  cachedTarget = {
    token: cfg.token,
    owner,
    repo,
    branch: repoRes.data.default_branch || 'main',
  };
  return cachedTarget;
}

async function putFileToCloud(
  target: CloudTarget,
  repoFilePath: string,
  contentBuf: Buffer,
  commitMessage: string
): Promise<void> {
  const apiPath = `/repos/${target.owner}/${target.repo}/contents/${repoFilePath}`;

  for (let attempt = 0; attempt < 2; attempt++) {
    const existing = await ghApiJson<GitHubContentItem>(
      `${apiPath}?ref=${encodeURIComponent(target.branch)}`,
      target.token
    );
    const sha = existing.status === 200 && existing.data?.sha ? existing.data.sha : undefined;

    const putRes = await ghApiJson<unknown>(apiPath, target.token, {
      method: 'PUT',
      body: {
        message: commitMessage,
        content: contentBuf.toString('base64'),
        branch: target.branch,
        ...(sha ? { sha } : {}),
      },
      timeoutMs: 12000,
    });

    if (!putRes.errorText) {
      return;
    }
    if (putRes.status === 409 && attempt === 0) {
      continue;
    }
    throw new Error(putRes.errorText);
  }
}

export function isCloudSyncConfigured(): boolean {
  return Boolean(getCloudConfig());
}

export async function initCloudStoreIfConfigured(
  storeFilePath: string,
  uploadsDirPath: string
): Promise<void> {
  if (!isCloudSyncConfigured()) return;

  try {
    const target = await resolveCloudTarget();
    if (!target) return;

    fs.mkdirSync(path.dirname(storeFilePath), { recursive: true });
    fs.mkdirSync(uploadsDirPath, { recursive: true });

    // Restore store.json if present in private GitHub repo
    const storeItem = await ghApiJson<GitHubContentItem>(
      `/repos/${target.owner}/${target.repo}/contents/store.json?ref=${encodeURIComponent(target.branch)}`,
      target.token
    );

    if (storeItem.status === 200 && storeItem.data?.content) {
      const decoded = Buffer.from(storeItem.data.content, 'base64').toString('utf8');
      JSON.parse(decoded); // Validate JSON before writing
      const tmp = `${storeFilePath}.${process.pid}.cloud.tmp`;
      fs.writeFileSync(tmp, decoded, 'utf8');
      fs.renameSync(tmp, storeFilePath);
    }

    // Restore uploaded photos if present in private GitHub repo
    const uploadsList = await ghApiJson<GitHubContentItem[]>(
      `/repos/${target.owner}/${target.repo}/contents/uploads?ref=${encodeURIComponent(target.branch)}`,
      target.token
    );

    if (uploadsList.status === 200 && Array.isArray(uploadsList.data)) {
      const files = uploadsList.data.filter(
        (item) => item.type === 'file' && /^[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(item.name)
      );
      for (let i = 0; i < files.length; i += 4) {
        const batch = files.slice(i, i + 4);
        await Promise.all(
          batch.map(async (item) => {
            const dest = path.resolve(uploadsDirPath, item.name);
            if (!dest.startsWith(uploadsDirPath + path.sep) || fs.existsSync(dest)) return;
            const buf = await ghApiRawBuffer(
              `/repos/${target.owner}/${target.repo}/contents/uploads/${item.name}?ref=${encodeURIComponent(target.branch)}`,
              target.token
            );
            if (buf && buf.length > 0) {
              fs.writeFileSync(dest, buf);
            }
          })
        );
      }
    }
  } catch (err) {
    console.warn('Cloud store startup restore warning:', err instanceof Error ? err.message : err);
  }
}

export function queueCloudStoreSync(storeJsonText: string): Promise<void> {
  if (!isCloudSyncConfigured()) return Promise.resolve();

  const task = cloudQueue.then(async () => {
    try {
      const target = await resolveCloudTarget();
      if (!target) return;
      await putFileToCloud(
        target,
        'store.json',
        Buffer.from(storeJsonText, 'utf8'),
        'Sync showroom data'
      );
    } catch (err) {
      console.warn('Cloud store sync warning:', err instanceof Error ? err.message : err);
    }
  });

  cloudQueue = task.catch(() => {});
  return task;
}

export function queueCloudUploadSync(filename: string, fileBuffer: Buffer): Promise<void> {
  if (!isCloudSyncConfigured()) return Promise.resolve();
  if (!/^[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(filename)) return Promise.resolve();

  const task = cloudQueue.then(async () => {
    try {
      const target = await resolveCloudTarget();
      if (!target) return;
      await putFileToCloud(
        target,
        `uploads/${filename}`,
        fileBuffer,
        `Upload showroom image ${filename}`
      );
    } catch (err) {
      console.warn('Cloud upload sync warning:', err instanceof Error ? err.message : err);
    }
  });

  cloudQueue = task.catch(() => {});
  return task;
}
