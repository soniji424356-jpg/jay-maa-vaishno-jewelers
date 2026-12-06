import fs from 'node:fs';
import path from 'node:path';
import { collectProjectSourceEntries, type ZipEntry } from './zip.ts';
import type { Category, Product, ShopSettings } from '../src/types.ts';

interface GitHubUserResponse {
  login: string;
}

interface GitHubRepoResponse {
  name: string;
  default_branch?: string;
  owner?: { login?: string };
}

interface GitHubRefResponse {
  object?: { sha?: string };
}

interface GitHubBlobResponse {
  sha: string;
}

interface GitHubTreeResponse {
  sha: string;
}

interface GitHubCommitResponse {
  sha: string;
}

export interface PublishGitHubParams {
  token: string;
  repoInput: string;
  rootDir: string;
  uploadsDir: string;
  sanitizedStoreSnapshot: {
    categories: Category[];
    products: Product[];
    settings: ShopSettings;
  };
}

export interface PublishGitHubResult {
  owner: string;
  repo: string;
  branch: string;
  repoUrl: string;
  renderDeployUrl: string;
  fileCount: number;
}

const VALID_SEGMENT_RE = /^[A-Za-z0-9._-]+$/;

export function parseRepoInput(raw: string): { owner?: string; repo: string } {
  let cleaned = raw.trim();
  if (!cleaned) {
    return { repo: 'jay-maa-vaishno-jewelers' };
  }

  cleaned = cleaned
    .split('#')[0]
    .split('?')[0]
    .trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/^github\.com\//i, '')
    .replace(/^\/+|\/+$/g, '')
    .replace(/\.git$/i, '');

  const parts = cleaned.split('/').filter(Boolean);
  if (parts.length === 1) {
    const repo = parts[0];
    if (!VALID_SEGMENT_RE.test(repo) || repo === '.' || repo === '..') {
      throw new Error('Invalid repository name. Use letters, numbers, hyphens, or underscores.');
    }
    return { repo };
  }
  if (parts.length >= 2) {
    const [owner, rawRepo] = parts;
    const repo = rawRepo.replace(/\.git$/i, '');
    if (
      !VALID_SEGMENT_RE.test(owner) ||
      !VALID_SEGMENT_RE.test(repo) ||
      owner === '.' ||
      owner === '..' ||
      repo === '.' ||
      repo === '..'
    ) {
      throw new Error('Invalid GitHub repository path. Use format: username/repository');
    }
    return { owner, repo };
  }

  throw new Error('Please enter either a repository name (e.g. jay-maa-vaishno-jewelers) or username/repo.');
}

async function ghRequest<T>(
  apiPath: string,
  token: string,
  options: { method?: string; body?: unknown } = {}
): Promise<{ status: number; data: T | null; errorText: string }> {
  const res = await fetch(`https://api.github.com${apiPath}`, {
    method: options.method || 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'JMV-Jewelers-Showroom',
      ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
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
        : text) || `GitHub API error (${res.status})`;
    return { status: res.status, data: parsed, errorText: msg };
  }

  return { status: res.status, data: parsed, errorText: '' };
}

function collectSeedEntries(params: PublishGitHubParams): ZipEntry[] {
  const entries: ZipEntry[] = [];
  entries.push({
    name: 'server/seed-store.json',
    data: Buffer.from(JSON.stringify(params.sanitizedStoreSnapshot, null, 2), 'utf8'),
  });

  const referencedUploads = new Set<string>();
  for (const p of params.sanitizedStoreSnapshot.products) {
    if (p.imageUrl.startsWith('/uploads/')) {
      referencedUploads.add(p.imageUrl.slice('/uploads/'.length));
    }
  }
  for (const c of params.sanitizedStoreSnapshot.categories) {
    if (c.coverImage.startsWith('/uploads/')) {
      referencedUploads.add(c.coverImage.slice('/uploads/'.length));
    }
  }
  if (params.sanitizedStoreSnapshot.settings.logoUrl?.startsWith('/uploads/')) {
    referencedUploads.add(params.sanitizedStoreSnapshot.settings.logoUrl.slice('/uploads/'.length));
  }

  for (const filename of referencedUploads) {
    if (!/^[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(filename)) continue;
    const fullPath = path.resolve(params.uploadsDir, filename);
    if (!fullPath.startsWith(params.uploadsDir + path.sep)) continue;
    if (fs.existsSync(fullPath)) {
      entries.push({
        name: `server/seed-uploads/${filename}`,
        data: fs.readFileSync(fullPath),
      });
    }
  }

  return entries;
}

export async function publishProjectToGitHub(params: PublishGitHubParams): Promise<PublishGitHubResult> {
  const token = params.token.trim();
  if (!token) {
    throw new Error('Please paste your GitHub token.');
  }

  const parsedRepo = parseRepoInput(params.repoInput);

  // 1. Identify authenticated GitHub user
  const userRes = await ghRequest<GitHubUserResponse>('/user', token);
  if (!userRes.data?.login) {
    if (userRes.status === 401 || userRes.status === 403) {
      throw new Error('GitHub Token is invalid or expired. Please generate a new classic token with "repo" permission.');
    }
    throw new Error(`Could not verify GitHub account: ${userRes.errorText}`);
  }

  const owner = parsedRepo.owner || userRes.data.login;
  const repo = parsedRepo.repo;

  // 2. Check repository or auto-create under the user's account
  let repoRes = await ghRequest<GitHubRepoResponse>(`/repos/${owner}/${repo}`, token);
  if (repoRes.status === 404) {
    if (owner.toLowerCase() !== userRes.data.login.toLowerCase()) {
      throw new Error(`Repository "${owner}/${repo}" was not found under your GitHub username "${userRes.data.login}".`);
    }
    const createRes = await ghRequest<GitHubRepoResponse>('/user/repos', token, {
      method: 'POST',
      body: {
        name: repo,
        description: "JAY MAA VAISHNO JEWELER'S — Royal Luxury Jewellery Showroom",
        private: false,
        auto_init: true,
      },
    });
    if (!createRes.data) {
      if (createRes.status === 403) {
        throw new Error('Your GitHub Token does not have "repo" permission. Please tick the "repo" checkbox when creating the token.');
      }
      throw new Error(`Could not create GitHub repository: ${createRes.errorText}`);
    }
    repoRes = createRes;
    await new Promise((r) => setTimeout(r, 900));
  } else if (!repoRes.data) {
    throw new Error(`Could not access GitHub repository: ${repoRes.errorText}`);
  }

  const branch = repoRes.data?.default_branch || 'main';

  // 3. Ensure branch has an initial commit before building Git tree
  let refRes = await ghRequest<GitHubRefResponse>(
    `/repos/${owner}/${repo}/git/ref/heads/${encodeURIComponent(branch)}`,
    token
  );

  if (refRes.status === 404 || refRes.status === 409) {
    const readmeInit = await ghRequest<unknown>(
      `/repos/${owner}/${repo}/contents/README.md`,
      token,
      {
        method: 'PUT',
        body: {
          message: 'Initialize repository',
          content: Buffer.from("# JAY MAA VAISHNO JEWELER'S\n").toString('base64'),
          branch,
        },
      }
    );
    if (readmeInit.errorText) {
      throw new Error(`Could not initialize empty repository: ${readmeInit.errorText}`);
    }
    refRes = await ghRequest<GitHubRefResponse>(
      `/repos/${owner}/${repo}/git/ref/heads/${encodeURIComponent(branch)}`,
      token
    );
  }

  const parentCommitSha = refRes.data?.object?.sha;
  if (!parentCommitSha) {
    throw new Error('Could not find target branch commit on GitHub.');
  }

  // 4. Collect clean project files + sanitized store snapshot (no secrets/adminAuth)
  const baseEntries = collectProjectSourceEntries(params.rootDir).filter(
    (e) => e.name !== 'server/seed-store.json' && !e.name.startsWith('server/seed-uploads/')
  );
  const allEntries = [...baseEntries, ...collectSeedEntries(params)];

  // 5. Upload file blobs in batches of 6
  const treeItems: Array<{ path: string; mode: '100644'; type: 'blob'; sha: string }> = [];
  const batchSize = 6;
  for (let i = 0; i < allEntries.length; i += batchSize) {
    const batch = allEntries.slice(i, i + batchSize);
    const uploadedBatch = await Promise.all(
      batch.map(async (entry) => {
        const blobRes = await ghRequest<GitHubBlobResponse>(`/repos/${owner}/${repo}/git/blobs`, token, {
          method: 'POST',
          body: {
            content: entry.data.toString('base64'),
            encoding: 'base64',
          },
        });
        if (!blobRes.data?.sha) {
          if (blobRes.status === 403 || blobRes.status === 404) {
            throw new Error('GitHub Token lacks write permission ("repo" scope). Please create a classic token with "repo" ticked.');
          }
          throw new Error(`Failed uploading "${entry.name}": ${blobRes.errorText}`);
        }
        return {
          path: entry.name,
          mode: '100644' as const,
          type: 'blob' as const,
          sha: blobRes.data.sha,
        };
      })
    );
    treeItems.push(...uploadedBatch);
  }

  // 6. Create complete root tree (no base_tree so messy mobile uploads are cleaned up)
  const treeRes = await ghRequest<GitHubTreeResponse>(`/repos/${owner}/${repo}/git/trees`, token, {
    method: 'POST',
    body: { tree: treeItems },
  });
  if (!treeRes.data?.sha) {
    throw new Error(`Failed creating repository tree: ${treeRes.errorText}`);
  }

  // 7. Create commit
  const commitRes = await ghRequest<GitHubCommitResponse>(`/repos/${owner}/${repo}/git/commits`, token, {
    method: 'POST',
    body: {
      message: "Deploy JAY MAA VAISHNO JEWELER'S showroom website",
      tree: treeRes.data.sha,
      parents: [parentCommitSha],
    },
  });
  if (!commitRes.data?.sha) {
    throw new Error(`Failed creating commit: ${commitRes.errorText}`);
  }

  // 8. Point branch ref to new commit
  const updateRefRes = await ghRequest<unknown>(
    `/repos/${owner}/${repo}/git/refs/heads/${encodeURIComponent(branch)}`,
    token,
    {
      method: 'PATCH',
      body: {
        sha: commitRes.data.sha,
        force: true,
      },
    }
  );
  if (updateRefRes.errorText) {
    throw new Error(`Failed updating branch "${branch}": ${updateRefRes.errorText}`);
  }

  const repoUrl = `https://github.com/${owner}/${repo}`;
  const renderDeployUrl = `https://render.com/deploy?repo=${encodeURIComponent(repoUrl)}`;

  return {
    owner,
    repo,
    branch,
    repoUrl,
    renderDeployUrl,
    fileCount: allEntries.length,
  };
}
