import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FolderPlus,
  Globe,
  Lock,
  LogOut,
  Plus,
  Rocket,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AuthStatusResponse,
  Category,
  DailyRates,
  Product,
  ShopSettings,
} from '../types.ts';
import { compressImageToDataUrl, exportCatalogueCsv } from '../lib/whatsapp.ts';
import { JewelImage } from './JewelImage.tsx';
import { RoyalEmblem } from './RoyalLogo.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';

interface AdminDashboardProps {
  categories: Category[];
  products: Product[];
  settings: ShopSettings;
  onRefreshCatalogue: () => Promise<void>;
  onExitAdmin: () => void;
  onJumpToQr: () => void;
}

type AdminTab = 'products' | 'rates' | 'categories' | 'publish' | 'backup' | 'settings';

const PURITY_PRESETS = [
  '22K Hallmarked (916)',
  '24K Pure Gold (999)',
  '18K Gold · Natural Diamond',
  '925 Sterling Silver',
  '24K Gold Plated · Kundan',
];

export function AdminDashboard({
  categories,
  products,
  settings,
  onRefreshCatalogue,
  onExitAdmin,
  onJumpToQr,
}: AdminDashboardProps) {
  // Token kept strictly in React memory (never localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  // Login / Setup fields
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submittingAuth, setSubmittingAuth] = useState(false);

  // Dashboard tabs & feedback
  const [activeTab, setActiveTab] = useState<AdminTab>('products');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Products state
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCatId, setFilterCatId] = useState('all');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isAddingProduct, setIsAddingProduct] = useState(false);
  const [confirmDeleteProductId, setConfirmDeleteProductId] = useState<string | null>(null);

  // Product form state
  const [prodCode, setProdCode] = useState('');
  const [prodName, setProdName] = useState('');
  const [prodCatId, setProdCatId] = useState('');
  const [prodPurity, setProdPurity] = useState('');
  const [prodWeight, setProdWeight] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodImage, setProdImage] = useState('');
  const [prodFeatured, setProdFeatured] = useState(false);
  const [prodLatest, setProdLatest] = useState(true);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);

  // Category state
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catCover, setCatCover] = useState('');
  const [savingCategory, setSavingCategory] = useState(false);
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(null);

  // Settings state
  const [settingsForm, setSettingsForm] = useState<ShopSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);

  // Daily Rates state
  const [ratesForm, setRatesForm] = useState<DailyRates>(settings.dailyRates);
  const [savingRates, setSavingRates] = useState(false);

  // Password change state
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  // Restore & source download state
  const [restoring, setRestoring] = useState(false);
  const [downloadingSource, setDownloadingSource] = useState(false);

  // Direct Publish to GitHub + Render state
  const [publishRepo, setPublishRepo] = useState('jay-maa-vaishno-jewelers');
  const [githubToken, setGithubToken] = useState('');
  const [showGithubToken, setShowGithubToken] = useState(false);
  const [publishingGithub, setPublishingGithub] = useState(false);
  const [publishResult, setPublishResult] = useState<{
    owner: string;
    repo: string;
    branch: string;
    repoUrl: string;
    renderDeployUrl: string;
    fileCount: number;
  } | null>(null);

  useEffect(() => {
    setSettingsForm(settings);
    setRatesForm(settings.dailyRates);
  }, [settings]);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/status')
      .then((res) => res.json())
      .then((data: AuthStatusResponse) => {
        if (active) {
          setAuthStatus(data);
          setAuthLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setAuthError('Unable to reach server authentication.');
          setAuthLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const showToast = (type: 'success' | 'error', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const authHeaders = (extra?: Record<string, string>): HeadersInit => ({
    ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    ...extra,
  });

  const handleSetupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (passwordInput.length < 8) {
      setAuthError('Please choose a password of at least 8 characters.');
      return;
    }
    if (passwordInput !== confirmPasswordInput) {
      setAuthError('Passwords do not match.');
      return;
    }
    setSubmittingAuth(true);
    try {
      const res = await fetch('/api/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Could not set owner password.');
        return;
      }
      setAuthToken(data.token);
      setAuthStatus({ needsSetup: false, usingEnvPasscode: false });
      setPasswordInput('');
      setConfirmPasswordInput('');
    } catch {
      setAuthError('Network error while configuring password.');
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!passwordInput) {
      setAuthError('Please enter your owner password.');
      return;
    }
    setSubmittingAuth(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Incorrect password.');
        return;
      }
      setAuthToken(data.token);
      setPasswordInput('');
    } catch {
      setAuthError('Network error while signing in.');
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleSignOut = () => {
    setAuthToken(null);
    setPasswordInput('');
    setNotice(null);
  };

  const categoryNameMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return products.filter((p) => {
      if (filterCatId !== 'all' && p.categoryId !== filterCatId) return false;
      if (!q) return true;
      return (
        p.designCode.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.purity.toLowerCase().includes(q)
      );
    });
  }, [products, filterCatId, searchTerm]);

  const openNewProductForm = () => {
    setEditingProduct(null);
    setIsAddingProduct(true);
    setProdCode(`JMV-${Math.floor(100 + Math.random() * 899)}`);
    setProdName('');
    setProdCatId(categories[0]?.id || '');
    setProdPurity('22K Hallmarked (916)');
    setProdWeight('');
    setProdDesc('');
    setProdImage('');
    setProdFeatured(false);
    setProdLatest(true);
  };

  const openEditProductForm = (product: Product) => {
    setIsAddingProduct(false);
    setEditingProduct(product);
    setProdCode(product.designCode);
    setProdName(product.name);
    setProdCatId(product.categoryId);
    setProdPurity(product.purity);
    setProdWeight(product.weight);
    setProdDesc(product.description);
    setProdImage(product.imageUrl);
    setProdFeatured(product.isFeatured);
    setProdLatest(product.isLatest);
  };

  const closeProductForm = () => {
    setIsAddingProduct(false);
    setEditingProduct(null);
  };

  const handlePhotoUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    onUploaded: (url: string) => void
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ dataUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('error', data.error || 'Could not upload photo.');
        return;
      }
      onUploaded(data.imageUrl);
      showToast('success', 'Photo uploaded successfully.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
    try {
      const payload = {
        designCode: prodCode.trim().toUpperCase(),
        name: prodName.trim(),
        categoryId: prodCatId,
        purity: prodPurity.trim(),
        weight: prodWeight.trim(),
        description: prodDesc.trim(),
        imageUrl: prodImage.trim(),
        isFeatured: prodFeatured,
        isLatest: prodLatest,
      };
      const url = editingProduct
        ? `/api/admin/products/${editingProduct.id}`
        : '/api/admin/products';
      const method = editingProduct ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('error', data.error || 'Failed to save design.');
        return;
      }
      await onRefreshCatalogue();
      closeProductForm();
      showToast('success', editingProduct ? 'Design updated.' : 'New design added to catalogue.');
    } catch {
      showToast('error', 'Network error while saving design.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/products/${id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (!res.ok) {
        const data = await res.json();
        showToast('error', data.error || 'Could not delete design.');
        return;
      }
      setConfirmDeleteProductId(null);
      await onRefreshCatalogue();
      showToast('success', 'Design removed from catalogue.');
    } catch {
      showToast('error', 'Network error while deleting design.');
    }
  };

  const handleSaveCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setSavingCategory(true);
    try {
      const url = editingCategory
        ? `/api/admin/categories/${editingCategory.id}`
        : '/api/admin/categories';
      const method = editingCategory ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          name: catName.trim(),
          description: catDesc.trim(),
          coverImage: catCover.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('error', data.error || 'Failed to save category.');
        return;
      }
      setEditingCategory(null);
      setCatName('');
      setCatDesc('');
      setCatCover('');
      await onRefreshCatalogue();
      showToast('success', editingCategory ? 'Category updated.' : 'Category created.');
    } catch {
      showToast('error', 'Network error while saving category.');
    } finally {
      setSavingCategory(false);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/categories/${id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('error', data.error || 'Could not delete category.');
        setConfirmDeleteCatId(null);
        return;
      }
      setConfirmDeleteCatId(null);
      await onRefreshCatalogue();
      showToast('success', 'Category deleted.');
    } catch {
      showToast('error', 'Network error while deleting category.');
    }
  };

  const handleDownloadBackup = async () => {
    try {
      const res = await fetch('/api/admin/backup', {
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('error', data.error || 'Could not export backup.');
        return;
      }
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `jay-maa-vaishno-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('success', 'Full JSON backup downloaded.');
    } catch {
      showToast('error', 'Failed to download backup.');
    }
  };

  const handleDownloadSourceZip = async () => {
    setDownloadingSource(true);
    try {
      const res = await fetch('/api/admin/download-source', {
        headers: authHeaders(),
      });
      if (!res.ok) {
        showToast('error', 'Could not package website source code.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'jay-maa-vaishno-jewelers-website.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('success', 'Full website source (.zip) downloaded to your phone.');
    } catch {
      showToast('error', 'Network error while downloading website ZIP.');
    } finally {
      setDownloadingSource(false);
    }
  };

  const handlePublishGithub = async (e: FormEvent) => {
    e.preventDefault();
    if (!githubToken.trim()) {
      showToast('error', 'Please paste your GitHub token first.');
      return;
    }
    setPublishingGithub(true);
    setPublishResult(null);
    try {
      const res = await fetch('/api/admin/publish-github', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          githubToken: githubToken.trim(),
          repo: publishRepo.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('error', data.error || 'Could not upload website to GitHub.');
        return;
      }
      setPublishResult(data);
      setGithubToken('');
      showToast('success', `Uploaded ${data.fileCount} website files to GitHub cleanly!`);
    } catch {
      showToast('error', 'Network error while uploading to GitHub.');
    } finally {
      setPublishingGithub(false);
    }
  };

  const handleRestoreBackup = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setRestoring(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await fetch('/api/admin/restore', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(parsed),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('error', data.error || 'Invalid backup file.');
        return;
      }
      await onRefreshCatalogue();
      showToast(
        'success',
        `Restored ${data.categoriesCount} categories and ${data.productsCount} designs.`
      );
    } catch {
      showToast('error', 'Could not read backup JSON file.');
    } finally {
      setRestoring(false);
    }
  };

  const persistLogoUrl = async (nextLogoUrl: string) => {
    setSavingSettings(true);
    try {
      const updatedForm = { ...settingsForm, logoUrl: nextLogoUrl };
      setSettingsForm(updatedForm);
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(updatedForm),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('error', data.error || 'Could not update showroom logo.');
        return;
      }
      await onRefreshCatalogue();
      showToast(
        'success',
        nextLogoUrl ? 'New showroom logo applied across website.' : 'Restored Royal Crown logo.'
      );
    } catch {
      showToast('error', 'Network error while updating logo.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(settingsForm),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('error', data.error || 'Could not save settings.');
        return;
      }
      await onRefreshCatalogue();
      showToast('success', 'Showroom settings updated.');
    } catch {
      showToast('error', 'Network error while saving settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveRates = async (e: FormEvent) => {
    e.preventDefault();
    setSavingRates(true);
    try {
      const res = await fetch('/api/admin/rates', {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(ratesForm),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('error', data.error || 'Could not update daily rates.');
        return;
      }
      await onRefreshCatalogue();
      showToast('success', 'Today’s gold and silver rates published to showroom.');
    } catch {
      showToast('error', 'Network error while updating daily rates.');
    } finally {
      setSavingRates(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (newPw.length < 8) {
      showToast('error', 'New password must be at least 8 characters.');
      return;
    }
    setSavingPw(true);
    try {
      const res = await fetch('/api/admin/change-password', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ currentPassword: currentPw, newPassword: newPw }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('error', data.error || 'Could not update password.');
        return;
      }
      setCurrentPw('');
      setNewPw('');
      showToast('success', 'Owner password changed successfully.');
    } catch {
      showToast('error', 'Network error while updating password.');
    } finally {
      setSavingPw(false);
    }
  };

  // Unauthenticated View: Setup or Sign In Gate
  if (!authToken) {
    return (
      <div className="min-h-screen bg-[#08080A] text-[#F6F1E7] flex flex-col justify-center items-center px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-[#D4AF37]/25 bg-[#101014] p-7 sm:p-8 shadow-2xl">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2.5">
              <RoyalEmblem className="w-8 h-8 shrink-0" logoUrl={settings.logoUrl} alt={settings.shopName} />
              <span className="font-display text-lg font-semibold gold-gradient-text">
                Owner Portal
              </span>
            </div>
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex items-center gap-1.5 text-xs text-[#A8A092] hover:text-[#F6F1E7] py-1.5 px-2 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Showroom</span>
            </button>
          </div>

          {authLoading ? (
            <p className="text-sm text-[#A8A092] py-8 text-center">Checking security status...</p>
          ) : authStatus?.needsSetup ? (
            <form onSubmit={handleSetupSubmit} className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-semibold text-[#F6F1E7] mb-1">
                  Claim Owner Access
                </h1>
                <p className="text-xs text-[#A8A092] leading-relaxed">
                  Create your private owner password to manage jewellery designs, photos, weights,
                  and categories from your phone or computer.
                </p>
              </div>

              {authError && (
                <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
                  {authError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#C8C0B4] mb-1.5">
                  Create Password (minimum 8 characters)
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Enter owner password"
                    className="w-full h-12 px-4 pr-11 rounded-lg bg-[#16161B] border border-white/15 text-sm text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 inline-flex items-center justify-center text-[#A8A092] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#C8C0B4] mb-1.5">
                  Confirm Password
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmPasswordInput}
                  onChange={(e) => setConfirmPasswordInput(e.target.value)}
                  placeholder="Re-enter owner password"
                  className="w-full h-12 px-4 rounded-lg bg-[#16161B] border border-white/15 text-sm text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <button
                type="submit"
                disabled={submittingAuth}
                className="w-full min-h-[48px] rounded-lg text-sm font-semibold text-[#08080A] gold-gradient-bg disabled:opacity-50 cursor-pointer"
              >
                {submittingAuth ? 'Securing Portal...' : 'Save Password & Enter Dashboard'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-semibold text-[#F6F1E7] mb-1">
                  Owner Sign In
                </h1>
                <p className="text-xs text-[#A8A092] leading-relaxed">
                  Authorized showroom access for {settings.shopName}. Customers do not have access to
                  this panel.
                </p>
              </div>

              {authError && (
                <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
                  {authError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#C8C0B4] mb-1.5">
                  Owner Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Enter owner password"
                    className="w-full h-12 px-4 pr-11 rounded-lg bg-[#16161B] border border-white/15 text-sm text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 inline-flex items-center justify-center text-[#A8A092] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submittingAuth}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-lg text-sm font-semibold text-[#08080A] gold-gradient-bg disabled:opacity-50 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                <span>{submittingAuth ? 'Verifying...' : 'Unlock Admin Panel'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // Authenticated Mobile-First Owner Dashboard
  return (
    <div className="min-h-screen bg-[#08080A] text-[#F6F1E7]">
      {/* Admin Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0D0D11]/95 backdrop-blur-md border-b border-[#D4AF37]/20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <RoyalEmblem className="w-8 h-8 shrink-0" logoUrl={settings.logoUrl} alt={settings.shopName} />
            <span className="font-display text-lg font-semibold gold-gradient-text truncate">
              Showroom Admin
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-white/15 text-[#E5DEC9] hover:border-[#D4AF37]/60 min-h-[40px] cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>View Showroom</span>
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-white/15 text-[#C8C0B4] hover:text-red-300 hover:border-red-400/40 min-h-[40px] cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-6xl mx-auto px-3 sm:px-6 flex flex-wrap items-center gap-x-1 gap-y-0.5 border-t border-white/5">
          {(
            [
              { key: 'products', label: `Designs (${products.length})` },
              { key: 'rates', label: "Today's Rates" },
              { key: 'publish', label: 'Publish Live' },
              { key: 'categories', label: `Categories (${categories.length})` },
              { key: 'backup', label: 'Backup & QR' },
              { key: 'settings', label: 'Shop & Security' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`px-3 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[42px] inline-flex items-center gap-1.5 ${
                activeTab === tab.key
                  ? 'border-[#D4AF37] text-[#E6C665]'
                  : tab.key === 'publish'
                    ? 'border-transparent text-[#E6C665]/90 hover:text-[#F5E6B8]'
                    : 'border-transparent text-[#9B9488] hover:text-[#F6F1E7]'
              }`}
            >
              {tab.key === 'publish' && <Rocket className="w-3.5 h-3.5" />}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {notice && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-sm flex items-center justify-between gap-3 ${
              notice.type === 'success'
                ? 'border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#F5E6B8]'
                : 'border-red-500/40 bg-red-500/10 text-red-200'
            }`}
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{notice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss notification"
              className="p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* TAB 1: PRODUCTS / DESIGNS */}
        {activeTab === 'products' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F6F1E7]">
                  Manage Jewellery Designs
                </h1>
                <p className="text-xs text-[#9B9488] mt-1">
                  Add photos from your phone camera, update weights or purity, and organize featured items.
                </p>
              </div>
              <button
                type="button"
                onClick={openNewProductForm}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-[#08080A] gold-gradient-bg min-h-[46px] cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Add New Design</span>
              </button>
            </div>

            {/* Add / Edit Design Drawer Card */}
            {(isAddingProduct || editingProduct) && (
              <form
                onSubmit={handleSaveProduct}
                className="rounded-2xl border border-[#D4AF37]/35 bg-[#111116] p-5 sm:p-7 space-y-5"
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <h2 className="font-display text-2xl font-semibold text-[#E6C665]">
                    {editingProduct ? `Edit ${editingProduct.designCode}` : 'Add New Jewellery Design'}
                  </h2>
                  <button
                    type="button"
                    onClick={closeProductForm}
                    aria-label="Cancel editing"
                    className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-[#A8A092] hover:text-[#F6F1E7] cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Mobile-First Photo Upload */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                  <div className="md:col-span-4 space-y-3">
                    <div className="aspect-[4/3] rounded-xl overflow-hidden border border-white/15 bg-[#18181F]">
                      <JewelImage
                        src={prodImage}
                        alt={prodName || 'Preview'}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <label className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#D4AF37]/45 bg-[#D4AF37]/10 text-xs font-semibold text-[#F5E6B8] hover:bg-[#D4AF37]/20 transition-colors cursor-pointer">
                      <Camera className="w-4 h-4" />
                      <span>{uploadingPhoto ? 'Uploading Photo...' : 'Upload Photo (Phone / Camera)'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        disabled={uploadingPhoto}
                        onChange={(e) => handlePhotoUpload(e, setProdImage)}
                      />
                    </label>
                  </div>

                  <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#C8C0B4] mb-1.5">
                        Unique Design Code *
                      </label>
                      <input
                        type="text"
                        required
                        value={prodCode}
                        onChange={(e) => setProdCode(e.target.value.toUpperCase())}
                        placeholder="e.g. JMV-GLD-105"
                        className="w-full h-11 px-3.5 rounded-lg bg-[#18181F] border border-white/15 text-sm font-mono text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#C8C0B4] mb-1.5">
                        Jewellery Category *
                      </label>
                      <select
                        required
                        value={prodCatId}
                        onChange={(e) => setProdCatId(e.target.value)}
                        className="w-full h-11 px-3.5 rounded-lg bg-[#18181F] border border-white/15 text-sm text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#C8C0B4] mb-1.5">
                        Design Name / Title *
                      </label>
                      <input
                        type="text"
                        required
                        value={prodName}
                        onChange={(e) => setProdName(e.target.value)}
                        placeholder="e.g. Royal Polki Bridal Choker"
                        className="w-full h-11 px-3.5 rounded-lg bg-[#18181F] border border-white/15 text-sm text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#C8C0B4] mb-1.5">
                        Purity / Carat *
                      </label>
                      <input
                        type="text"
                        required
                        value={prodPurity}
                        onChange={(e) => setProdPurity(e.target.value)}
                        placeholder="e.g. 22K Hallmarked (916)"
                        className="w-full h-11 px-3.5 rounded-lg bg-[#18181F] border border-white/15 text-sm text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
                      />
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {PURITY_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setProdPurity(preset)}
                            className="text-[11px] px-2 py-1 rounded bg-white/5 hover:bg-[#D4AF37]/20 text-[#C8C0B4] hover:text-[#F5E6B8] cursor-pointer"
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#C8C0B4] mb-1.5">
                        Product Weight *
                      </label>
                      <input
                        type="text"
                        required
                        value={prodWeight}
                        onChange={(e) => setProdWeight(e.target.value)}
                        placeholder="e.g. 34.50 g"
                        className="w-full h-11 px-3.5 rounded-lg bg-[#18181F] border border-white/15 text-sm font-mono text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#C8C0B4] mb-1.5">
                        Craftsmanship Notes (No Prices)
                      </label>
                      <textarea
                        rows={3}
                        value={prodDesc}
                        onChange={(e) => setProdDesc(e.target.value)}
                        placeholder="Describe stone work, finish, occasion, or customization availability..."
                        className="w-full p-3.5 rounded-lg bg-[#18181F] border border-white/15 text-sm text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>

                    <div className="sm:col-span-2 flex flex-wrap items-center gap-6 pt-1">
                      <label className="inline-flex items-center gap-2.5 text-sm text-[#E5DEC9] cursor-pointer min-h-[40px]">
                        <input
                          type="checkbox"
                          checked={prodFeatured}
                          onChange={(e) => setProdFeatured(e.target.checked)}
                          className="w-4 h-4 accent-[#D4AF37]"
                        />
                        <span>Featured Design</span>
                      </label>
                      <label className="inline-flex items-center gap-2.5 text-sm text-[#E5DEC9] cursor-pointer min-h-[40px]">
                        <input
                          type="checkbox"
                          checked={prodLatest}
                          onChange={(e) => setProdLatest(e.target.checked)}
                          className="w-4 h-4 accent-[#D4AF37]"
                        />
                        <span>Latest Arrival</span>
                      </label>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-white/10">
                  <button
                    type="button"
                    onClick={closeProductForm}
                    className="px-5 py-2.5 rounded-lg text-sm font-medium border border-white/15 text-[#C8C0B4] hover:text-[#F6F1E7] min-h-[44px] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingProduct || uploadingPhoto}
                    className="px-6 py-2.5 rounded-lg text-sm font-semibold text-[#08080A] gold-gradient-bg disabled:opacity-50 min-h-[44px] cursor-pointer"
                  >
                    {savingProduct ? 'Saving...' : editingProduct ? 'Update Design' : 'Publish Design'}
                  </button>
                </div>
              </form>
            )}

            {/* Admin Search & Category Filter */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-7 relative">
                <Search className="w-4 h-4 text-[#D4AF37] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by design code or name..."
                  className="w-full h-11 pl-10 pr-4 rounded-lg bg-[#121216] border border-white/15 text-sm text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div className="sm:col-span-5">
                <select
                  value={filterCatId}
                  onChange={(e) => setFilterCatId(e.target.value)}
                  aria-label="Filter designs by category"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#121216] border border-white/15 text-sm text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
                >
                  <option value="all">All Categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Product List */}
            <div className="space-y-3">
              {filteredProducts.map((product) => (
                <div
                  key={product.id}
                  className="rounded-xl border border-white/10 bg-[#111115] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-20 h-16 rounded-lg overflow-hidden bg-[#18181F] shrink-0 border border-white/10">
                      <JewelImage
                        src={product.imageUrl}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#A8A092]">
                        <span className="font-mono text-[#E6C665]">{product.designCode}</span>
                        <span aria-hidden="true">·</span>
                        <span>{categoryNameMap.get(product.categoryId) || 'Category'}</span>
                      </div>
                      <h3 className="font-display text-lg sm:text-xl font-semibold text-[#F6F1E7] truncate">
                        {product.name}
                      </h3>
                      <p className="text-xs text-[#B5AEA2] truncate">
                        {product.purity} <span aria-hidden="true">·</span>{' '}
                        <span className="font-mono tabular-nums text-[#F6F1E7]">{product.weight}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditProductForm(product)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/15 hover:border-[#D4AF37] text-xs font-medium text-[#F6F1E7] min-h-[42px] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>Edit</span>
                    </button>

                    {confirmDeleteProductId === product.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(product.id)}
                          className="px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold min-h-[42px] cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteProductId(null)}
                          className="px-3 py-2 rounded-lg border border-white/15 text-xs text-[#C8C0B4] min-h-[42px] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteProductId(product.id)}
                        aria-label={`Delete ${product.name}`}
                        className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-white/15 hover:border-red-500/60 text-[#A8A092] hover:text-red-300 min-h-[42px] min-w-[42px] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: CATEGORIES */}
        {activeTab === 'categories' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleSaveCategory}
              className="lg:col-span-5 rounded-2xl border border-[#D4AF37]/30 bg-[#111116] p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center gap-2 text-[#E6C665]">
                <FolderPlus className="w-5 h-5" />
                <h2 className="font-display text-2xl font-semibold">
                  {editingCategory ? `Edit "${editingCategory.name}"` : 'Create Category'}
                </h2>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#C8C0B4] mb-1.5">
                  Category Name *
                </label>
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="e.g. Bridal Chokers"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#18181F] border border-white/15 text-sm text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#C8C0B4] mb-1.5">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Short description of this jewellery department..."
                  className="w-full p-3.5 rounded-lg bg-[#18181F] border border-white/15 text-sm text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#C8C0B4]">
                  Category Cover Photo
                </label>
                {catCover && (
                  <div className="aspect-[4/3] w-44 rounded-lg overflow-hidden border border-white/15">
                    <JewelImage src={catCover} alt={catName || 'Category cover'} />
                  </div>
                )}
                <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-xs font-semibold text-[#F5E6B8] cursor-pointer min-h-[42px]">
                  <Camera className="w-4 h-4" />
                  <span>{uploadingPhoto ? 'Uploading...' : 'Choose Cover Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    disabled={uploadingPhoto}
                    onChange={(e) => handlePhotoUpload(e, setCatCover)}
                  />
                </label>
              </div>

              <div className="flex items-center gap-3 pt-2">
                {editingCategory && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCategory(null);
                      setCatName('');
                      setCatDesc('');
                      setCatCover('');
                    }}
                    className="px-4 py-2.5 rounded-lg border border-white/15 text-xs font-medium text-[#C8C0B4] min-h-[44px] cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={savingCategory || uploadingPhoto}
                  className="flex-1 px-5 py-2.5 rounded-lg text-sm font-semibold text-[#08080A] gold-gradient-bg disabled:opacity-50 min-h-[44px] cursor-pointer"
                >
                  {savingCategory ? 'Saving...' : editingCategory ? 'Update Category' : 'Add Category'}
                </button>
              </div>
            </form>

            <div className="lg:col-span-7 space-y-3">
              {categories.map((cat) => {
                const count = products.filter((p) => p.categoryId === cat.id).length;
                return (
                  <div
                    key={cat.id}
                    className="rounded-xl border border-white/10 bg-[#111115] p-4 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-14 h-12 rounded-lg overflow-hidden bg-[#18181F] shrink-0">
                        <JewelImage src={cat.coverImage} alt={cat.name} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-display text-lg font-semibold text-[#F6F1E7] truncate">
                          {cat.name}
                        </h3>
                        <p className="text-xs text-[#9B9488] tabular-nums">
                          {count} {count === 1 ? 'design' : 'designs'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCategory(cat);
                          setCatName(cat.name);
                          setCatDesc(cat.description);
                          setCatCover(cat.coverImage);
                        }}
                        className="px-3 py-2 rounded-lg border border-white/15 hover:border-[#D4AF37] text-xs font-medium text-[#F6F1E7] min-h-[40px] cursor-pointer"
                      >
                        Edit
                      </button>

                      {confirmDeleteCatId === cat.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(cat.id)}
                            className="px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold min-h-[40px] cursor-pointer"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCatId(null)}
                            className="px-2.5 py-2 rounded-lg border border-white/15 text-xs text-[#C8C0B4] min-h-[40px] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCatId(cat.id)}
                          aria-label={`Delete category ${cat.name}`}
                          className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-white/15 hover:border-red-500/50 text-[#A8A092] hover:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB: PUBLISH WEBSITE LIVE (MOBILE-FIRST 1-TAP GITHUB + RENDER) */}
        {activeTab === 'publish' && (
          <div className="max-w-4xl space-y-6">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F6F1E7]">
                Publish Website Live (Phone Friendly · Free)
              </h1>
              <p className="text-xs sm:text-sm text-[#A8A092] mt-1 leading-relaxed">
                No ZIP extracting, no terminal commands, and no broken mobile folder uploads. Upload
                your complete showroom website straight from here to GitHub and launch on Render.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Step 1: Create 1-time GitHub Token */}
              <div className="lg:col-span-5 rounded-2xl border border-[#D4AF37]/25 bg-[#111116] p-5 sm:p-6 space-y-4">
                <div className="flex items-center gap-2 text-[#E6C665]">
                  <Globe className="w-5 h-5" />
                  <h2 className="font-display text-xl font-semibold">Step 1: Get Free GitHub Key</h2>
                </div>
                <ol className="space-y-2.5 text-xs sm:text-sm text-[#C8C0B4] list-decimal list-inside leading-relaxed">
                  <li>
                    Tap the button below to open GitHub (already pre-selected with{' '}
                    <span className="text-[#F5E6B8] font-medium">repo</span> permission).
                  </li>
                  <li>
                    Scroll down on GitHub and tap the green{' '}
                    <span className="text-[#F6F1E7] font-semibold">Generate token</span> button.
                  </li>
                  <li>Copy that key and paste it in Step 2 on this page.</li>
                </ol>
                <a
                  href="https://github.com/settings/tokens/new?scopes=repo&description=JMV-Jewelers-Website"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#D4AF37]/45 bg-[#D4AF37]/10 text-xs sm:text-sm font-semibold text-[#F5E6B8] hover:bg-[#D4AF37]/20 transition-colors"
                >
                  <span>Open GitHub Key Generator</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
                <p className="text-[11px] text-[#8E877B] leading-relaxed">
                  Your token is used only once for this upload and is never stored on disk or in your
                  database.
                </p>
              </div>

              {/* Step 2: Direct Automatic Upload */}
              <form
                onSubmit={handlePublishGithub}
                className="lg:col-span-7 rounded-2xl border border-[#D4AF37]/30 bg-[#111116] p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-center gap-2 text-[#E6C665]">
                  <Rocket className="w-5 h-5" />
                  <h2 className="font-display text-xl font-semibold">
                    Step 2: Upload Full Website to GitHub
                  </h2>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#C8C0B4] mb-1.5">
                    GitHub Repository Name or Link
                  </label>
                  <input
                    type="text"
                    value={publishRepo}
                    onChange={(e) => setPublishRepo(e.target.value)}
                    placeholder="e.g. jay-maa-vaishno-jewelers or username/repo"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#18181F] border border-white/15 text-sm text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
                  />
                  <p className="text-[11px] text-[#8E877B] mt-1">
                    Leave as <code className="font-mono text-[#E6C665]">jay-maa-vaishno-jewelers</code>{' '}
                    to create a clean repository automatically, or paste your existing GitHub link.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#C8C0B4] mb-1.5">
                    Paste GitHub Token *
                  </label>
                  <div className="relative">
                    <input
                      type={showGithubToken ? 'text' : 'password'}
                      required
                      value={githubToken}
                      onChange={(e) => setGithubToken(e.target.value)}
                      placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                      className="w-full h-11 px-3.5 pr-11 rounded-lg bg-[#18181F] border border-white/15 text-sm font-mono text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowGithubToken((v) => !v)}
                      aria-label={showGithubToken ? 'Hide token' : 'Show token'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 inline-flex items-center justify-center text-[#A8A092] cursor-pointer"
                    >
                      {showGithubToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={publishingGithub}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-[#08080A] gold-gradient-bg disabled:opacity-50 cursor-pointer"
                >
                  <Rocket className="w-4 h-4" />
                  <span>
                    {publishingGithub
                      ? 'Uploading All Website Files to GitHub...'
                      : 'Upload Website to GitHub Automatically'}
                  </span>
                </button>
              </form>
            </div>

            {/* Step 3: Launch on Render */}
            {publishResult && (
              <div className="rounded-2xl border border-[#D4AF37]/50 bg-[#15130D] p-5 sm:p-7 space-y-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-6 h-6 text-[#E6C665] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-display text-2xl font-semibold text-[#F5E6B8]">
                      Step 3: Launch Live Website Link (Free)
                    </h3>
                    <p className="text-xs sm:text-sm text-[#D6CFC2] mt-1 leading-relaxed">
                      All {publishResult.fileCount} files (including your shop settings, daily rates,
                      and Render configuration) are now uploaded to{' '}
                      <a
                        href={publishResult.repoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline text-[#E6C665]"
                      >
                        {publishResult.owner}/{publishResult.repo}
                      </a>
                      .
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href={publishResult.renderDeployUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold text-[#08080A] gold-gradient-bg min-h-[48px]"
                  >
                    <span>Launch Live Website on Render (Free)</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <a
                    href={publishResult.repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-medium border border-white/20 text-[#F6F1E7] hover:border-[#D4AF37] min-h-[48px]"
                  >
                    <span>View on GitHub</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>

                <p className="text-xs text-[#B8B0A0] leading-relaxed">
                  After tapping <span className="text-[#F5E6B8] font-medium">Launch Live Website on Render</span>, sign in with GitHub and tap{' '}
                  <span className="text-[#F6F1E7] font-semibold">Deploy Blueprint</span> (or{' '}
                  <span className="text-[#F6F1E7] font-semibold">Apply</span>). Within 2 minutes, your
                  permanent live showroom link will be ready. If you already created a service on
                  Render with this repo, just tap <span className="text-[#F6F1E7] font-semibold">Manual Deploy → Deploy latest commit</span>.
                </p>
              </div>
            )}

            {/* Permanent Data & 24/7 Awake Setup on Render Free Tier */}
            <div className="rounded-2xl border border-white/10 bg-[#111116] p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2 text-[#E6C665]">
                <ShieldCheck className="w-5 h-5" />
                <h2 className="font-display text-xl font-semibold">
                  Keep Password, Photos &amp; Website Active 24/7 (Free)
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-[#A8A092] leading-relaxed">
                Render’s Free plan sleeps after 15 minutes of inactivity and resets temporary files.
                To keep your owner password, shop number, rates, and photos saved forever:
              </p>
              <ol className="space-y-2 text-xs sm:text-sm text-[#C8C0B4] list-decimal list-inside leading-relaxed">
                <li>
                  Open your service on Render → <span className="text-[#F6F1E7] font-medium">Environment</span> → Add{' '}
                  <code className="font-mono text-[#E6C665]">GITHUB_DATA_TOKEN</code> with your GitHub
                  token (creates a private backup repo automatically) and optionally{' '}
                  <code className="font-mono text-[#E6C665]">ADMIN_PASSCODE</code> for a permanent fixed password.
                </li>
                <li>
                  To prevent 15-minute sleep mode, create a free monitor on{' '}
                  <a
                    href="https://uptimerobot.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#E6C665] underline"
                  >
                    UptimeRobot.com
                  </a>{' '}
                  every 5 minutes pointing to your live <code className="font-mono text-[#E6C665]">/api/health</code> URL.
                </li>
              </ol>
            </div>
          </div>
        )}

        {/* TAB 3: BACKUP, EXPORT & QR */}
        {activeTab === 'backup' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-white/10 bg-[#111116] p-6 space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#F6F1E7]">
                Export &amp; Backup Catalogue Data
              </h2>
              <p className="text-sm text-[#A8A092] leading-relaxed">
                Keep complete ownership of your showroom data. Download a full JSON backup to restore
                your catalogue anytime, or export a spreadsheet-ready CSV for inventory review.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleDownloadBackup}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-[#08080A] gold-gradient-bg min-h-[46px] cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Full JSON Backup</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportCatalogueCsv(products, categories)}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-medium border border-[#D4AF37]/35 text-[#F6F1E7] hover:border-[#D4AF37] min-h-[46px] cursor-pointer"
                >
                  <Download className="w-4 h-4 text-[#D4AF37]" />
                  <span>Export Catalogue CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSourceZip}
                  disabled={downloadingSource}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-medium border border-[#D4AF37]/35 text-[#F5E6B8] hover:border-[#D4AF37] min-h-[46px] cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-4 h-4 text-[#D4AF37]" />
                  <span>
                    {downloadingSource ? 'Preparing ZIP...' : 'Download Website Code (.zip)'}
                  </span>
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#111116] p-6 space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#F6F1E7]">
                Restore From Backup &amp; Showroom QR
              </h2>
              <p className="text-sm text-[#A8A092] leading-relaxed">
                Restore your categories, designs, and shop settings from a previously downloaded JSON
                backup file, or open your printable showroom QR code standee.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <label className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-medium border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#F5E6B8] hover:bg-[#D4AF37]/20 min-h-[46px] cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>{restoring ? 'Restoring Backup...' : 'Import JSON Backup'}</span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    className="sr-only"
                    disabled={restoring}
                    onChange={handleRestoreBackup}
                  />
                </label>

                <button
                  type="button"
                  onClick={onJumpToQr}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-medium border border-white/15 text-[#F6F1E7] hover:border-[#D4AF37] min-h-[46px] cursor-pointer"
                >
                  <span>Open Showroom QR Standee</span>
                </button>
                <PWAInstallButton label="Install App on Phone Home Screen" variant="gold" />
              </div>
            </div>
          </div>
        )}

        {/* TAB: TODAY'S GOLD & SILVER RATES */}
        {activeTab === 'rates' && (
          <div className="max-w-3xl space-y-6">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F6F1E7]">
                Today’s Gold &amp; Silver Rates
              </h1>
              <p className="text-xs text-[#9B9488] mt-1">
                Update daily bullion rates in seconds from your phone. Published rates appear in the
                royal header strip at the top of your showroom.
              </p>
            </div>

            <form
              onSubmit={handleSaveRates}
              className="rounded-2xl border border-[#D4AF37]/30 bg-[#111116] p-5 sm:p-7 space-y-5"
            >
              <label className="flex items-center justify-between gap-4 pb-4 border-b border-white/10 cursor-pointer">
                <div>
                  <span className="block text-sm font-semibold text-[#F6F1E7]">
                    Display Daily Rate Strip at Top of Website
                  </span>
                  <span className="block text-xs text-[#9B9488] mt-0.5">
                    Turn off anytime if you prefer to hide daily market rates.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={ratesForm.enabled}
                  onChange={(e) => setRatesForm({ ...ratesForm, enabled: e.target.checked })}
                  className="w-5 h-5 accent-[#D4AF37] shrink-0"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#C8C0B4] mb-1.5">
                    24K Gold Rate
                  </label>
                  <input
                    type="text"
                    value={ratesForm.gold24k}
                    onChange={(e) => setRatesForm({ ...ratesForm, gold24k: e.target.value })}
                    placeholder="e.g. ₹78,500 / 10g"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#18181F] border border-white/15 text-sm font-mono text-[#F5E6B8] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#C8C0B4] mb-1.5">
                    Silver 100% Rate
                  </label>
                  <input
                    type="text"
                    value={ratesForm.silver100}
                    onChange={(e) => setRatesForm({ ...ratesForm, silver100: e.target.value })}
                    placeholder="e.g. ₹94,000 / kg"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#18181F] border border-white/15 text-sm font-mono text-[#F5E6B8] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
                <p className="text-xs text-[#9B9488]">
                  Individual product prices remain hidden from customers.
                </p>
                <button
                  type="submit"
                  disabled={savingRates}
                  className="px-6 py-3 rounded-lg text-sm font-semibold text-[#08080A] gold-gradient-bg disabled:opacity-50 min-h-[46px] cursor-pointer"
                >
                  {savingRates ? 'Publishing...' : "Publish Today's Rates"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 4: SHOP SETTINGS & SECURITY */}
        {activeTab === 'settings' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleSaveSettings}
              className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#111116] p-6 space-y-4"
            >
              <div className="flex items-center gap-2 text-[#E6C665]">
                <Settings className="w-5 h-5" />
                <h2 className="font-display text-2xl font-semibold">Showroom &amp; WhatsApp Settings</h2>
              </div>

              {/* Showroom Logo Upload / Reset */}
              <div className="rounded-xl border border-[#D4AF37]/25 bg-[#15151B] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-14 h-14 rounded-full border border-[#D4AF37]/35 bg-[#0C0C10] flex items-center justify-center shrink-0 p-1">
                    <RoyalEmblem
                      className="w-full h-full"
                      logoUrl={settingsForm.logoUrl}
                      alt={settingsForm.shopName}
                    />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#F6F1E7]">Showroom Logo</p>
                    <p className="text-xs text-[#9B9488]">
                      Upload your own shop logo from phone gallery, or keep the Royal Crown crest.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#D4AF37]/45 bg-[#D4AF37]/10 text-xs font-semibold text-[#F5E6B8] hover:bg-[#D4AF37]/20 min-h-[42px] cursor-pointer">
                    <Camera className="w-4 h-4" />
                    <span>{uploadingPhoto ? 'Uploading...' : 'Change Logo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      disabled={uploadingPhoto || savingSettings}
                      onChange={(e) => handlePhotoUpload(e, (url) => { void persistLogoUrl(url); })}
                    />
                  </label>
                  {settingsForm.logoUrl && (
                    <button
                      type="button"
                      disabled={savingSettings}
                      onClick={() => { void persistLogoUrl(''); }}
                      className="px-3.5 py-2.5 rounded-lg border border-white/15 text-xs font-medium text-[#C8C0B4] hover:text-[#F6F1E7] hover:border-[#D4AF37]/50 min-h-[42px] cursor-pointer"
                    >
                      Use Royal Crown
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#C8C0B4] mb-1.5">Shop Name</label>
                  <input
                    type="text"
                    required
                    value={settingsForm.shopName}
                    onChange={(e) => setSettingsForm({ ...settingsForm, shopName: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-lg bg-[#18181F] border border-white/15 text-sm text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#C8C0B4] mb-1.5">
                    WhatsApp Number (with country code, e.g. 9198XXXXXXXX)
                  </label>
                  <input
                    type="tel"
                    required
                    value={settingsForm.whatsappNumber}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        whatsappNumber: e.target.value.replace(/[^0-9]/g, ''),
                      })
                    }
                    className="w-full h-11 px-3.5 rounded-lg bg-[#18181F] border border-white/15 text-sm font-mono text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#C8C0B4] mb-1.5">
                    Display Phone Number
                  </label>
                  <input
                    type="text"
                    value={settingsForm.phoneDisplay}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, phoneDisplay: e.target.value })
                    }
                    className="w-full h-11 px-3.5 rounded-lg bg-[#18181F] border border-white/15 text-sm font-mono text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#C8C0B4] mb-1.5">
                    Showroom Address
                  </label>
                  <input
                    type="text"
                    value={settingsForm.address}
                    onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-lg bg-[#18181F] border border-white/15 text-sm text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#C8C0B4] mb-1.5">City / State</label>
                  <input
                    type="text"
                    value={settingsForm.city}
                    onChange={(e) => setSettingsForm({ ...settingsForm, city: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-lg bg-[#18181F] border border-white/15 text-sm text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#C8C0B4] mb-1.5">Opening Hours</label>
                  <input
                    type="text"
                    value={settingsForm.hours}
                    onChange={(e) => setSettingsForm({ ...settingsForm, hours: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-lg bg-[#18181F] border border-white/15 text-sm text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#C8C0B4] mb-1.5">
                    Custom Public Website URL for QR Code (Optional)
                  </label>
                  <input
                    type="url"
                    value={settingsForm.qrBaseUrl}
                    onChange={(e) => setSettingsForm({ ...settingsForm, qrBaseUrl: e.target.value })}
                    placeholder="Leave blank to automatically use your current live website URL"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#18181F] border border-white/15 text-sm text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="block text-xs font-medium text-[#C8C0B4]">
                      Google Search Verification Code (Optional)
                    </label>
                    <a
                      href="https://search.google.com/search-console"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-[#E6C665] hover:underline inline-flex items-center gap-1"
                    >
                      <span>Open Google Search Console</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <input
                    type="text"
                    value={settingsForm.googleVerificationCode || ''}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, googleVerificationCode: e.target.value })
                    }
                    placeholder="Paste HTML tag or code from Google Search Console"
                    className="w-full h-11 px-3.5 rounded-lg bg-[#18181F] border border-white/15 text-sm font-mono text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="px-6 py-3 rounded-lg text-sm font-semibold text-[#08080A] gold-gradient-bg disabled:opacity-50 min-h-[46px] cursor-pointer"
              >
                {savingSettings ? 'Saving Settings...' : 'Save Showroom Settings'}
              </button>
            </form>

            <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#111116] p-6 space-y-4">
              <div className="flex items-center gap-2 text-[#E6C665]">
                <ShieldCheck className="w-5 h-5" />
                <h2 className="font-display text-2xl font-semibold">Owner Security</h2>
              </div>

              {authStatus?.usingEnvPasscode ? (
                <p className="text-sm text-[#A8A092] leading-relaxed">
                  Owner password is currently managed via the server-side{' '}
                  <code className="font-mono text-[#E6C665]">ADMIN_PASSCODE</code> environment secret.
                </p>
              ) : (
                <form onSubmit={handleChangePassword} className="space-y-4">
                  <p className="text-xs text-[#A8A092]">
                    Update your private owner password anytime.
                  </p>
                  <div>
                    <label className="block text-xs font-medium text-[#C8C0B4] mb-1.5">
                      Current Password
                    </label>
                    <input
                      type="password"
                      required
                      value={currentPw}
                      onChange={(e) => setCurrentPw(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-lg bg-[#18181F] border border-white/15 text-sm text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#C8C0B4] mb-1.5">
                      New Password (min 8 characters)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newPw}
                      onChange={(e) => setNewPw(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-lg bg-[#18181F] border border-white/15 text-sm text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingPw}
                    className="w-full py-3 rounded-lg text-sm font-semibold border border-[#D4AF37]/45 text-[#F5E6B8] hover:bg-[#D4AF37]/15 min-h-[46px] cursor-pointer"
                  >
                    {savingPw ? 'Updating Password...' : 'Update Owner Password'}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
