import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Cloud,
  LogOut,
  Plus,
  Search,
  Grid,
  List,
  SlidersHorizontal,
  Download,
  Trash2,
  Calendar,
  Layers,
  Sparkles,
  RefreshCw,
  FolderOpen,
  FolderClosed,
  FolderPlus,
  Maximize2,
  FileImage,
  ExternalLink,
  Loader2,
  AlertCircle,
  Eye,
  Check,
  ChevronRight,
  Folder,
  Menu,
  X
} from "lucide-react";
import { Photo, ViewMode, SortField, Folder as FolderType } from "./types";
import LoginView from "./components/LoginView";
import UploadModal from "./components/UploadModal";
import Lightbox from "./components/Lightbox";

export default function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem("vault_token"));
  const [username, setUsername] = useState<string | null>(localStorage.getItem("vault_username"));
  const [isVerifying, setIsVerifying] = useState(false);

  // Photos State
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Folders State
  const [folders, setFolders] = useState<FolderType[]>([]);
  const [loadingFolders, setLoadingFolders] = useState(false);
  const [activeFolderId, setActiveFolderId] = useState<string | "all" | "root">("all");
  const [isCreateFolderOpen, setIsCreateFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");

  // Search and view filters
  const [searchTerm, setSearchTerm] = useState("");
  const [sortField, setSortField] = useState<SortField>("uploadTimeDesc");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");

  // Selection states for batch actions
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Folder batch moving states
  const [isMoveFolderOpen, setIsMoveFolderOpen] = useState(false);

  // Modals / Drawer toggles
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [activePhotoIdx, setActivePhotoIdx] = useState<number | null>(null);

  // Mobile sidebar menu drawer state
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Batch downloading progress modal
  const [batchDownloadingCount, setBatchDownloadingCount] = useState<number | null>(null);
  const [batchDownloadingTotal, setBatchDownloadingTotal] = useState<number>(0);

  // Verify token on mount or token change
  useEffect(() => {
    if (token) {
      verifyToken(token);
    }
  }, [token]);

  const verifyToken = async (authToken: string) => {
    setIsVerifying(true);
    try {
      const res = await fetch("/api/auth/me", {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setUsername(data.username);
        fetchPhotos(authToken);
        fetchFolders(authToken);
      } else {
        handleLogout();
      }
    } catch (err) {
      console.error("Token verification failed:", err);
      fetchPhotos(authToken);
      fetchFolders(authToken);
    } finally {
      setIsVerifying(false);
    }
  };

  const fetchPhotos = async (authToken = token) => {
    if (!authToken) return;
    setLoadingPhotos(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/photos", {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setPhotos(data.photos || []);
      } else {
        setErrorMsg("获取图片列表失败，请刷新重试");
      }
    } catch (err) {
      setErrorMsg("网络异常，无法获取图片数据");
    } finally {
      setLoadingPhotos(false);
    }
  };

  const fetchFolders = async (authToken = token) => {
    if (!authToken) return;
    setLoadingFolders(true);
    try {
      const res = await fetch("/api/folders", {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setFolders(data.folders || []);
      }
    } catch (err) {
      console.error("Failed to fetch folders:", err);
    } finally {
      setLoadingFolders(false);
    }
  };

  const handleLoginSuccess = (newToken: string, newUsername: string) => {
    localStorage.setItem("vault_token", newToken);
    localStorage.setItem("vault_username", newUsername);
    setToken(newToken);
    setUsername(newUsername);
  };

  const handleLogout = async () => {
    if (token) {
      try {
        await fetch(`/api/auth/logout?token=${token}`, { method: "POST" });
      } catch (e) {
        console.error("Error logging out from server:", e);
      }
    }
    localStorage.removeItem("vault_token");
    localStorage.removeItem("vault_username");
    setToken(null);
    setUsername(null);
    setPhotos([]);
    setFolders([]);
    setSelectedIds([]);
    setActiveFolderId("all");
  };

  // Create folder
  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim() || !token) return;
    try {
      const res = await fetch("/api/folders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: newFolderName.trim() }),
      });
      if (res.ok) {
        const data = await res.json();
        setFolders((prev) => [...prev, data.folder]);
        setActiveFolderId(data.folder.id); // Switch to newly created folder
        setNewFolderName("");
        setIsCreateFolderOpen(false);
      } else {
        const err = await res.json();
        alert(err.error || "创建文件夹失败");
      }
    } catch (e) {
      alert("网络异常，创建文件夹失败");
    }
  };

  // Delete Folder
  const handleDeleteFolder = async (folderId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("确定要删除这个文件夹吗？文件夹内的图片不会被删除，会被自动移回“根目录(未分类)”。") || !token) {
      return;
    }
    try {
      const res = await fetch(`/api/folders/${folderId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setFolders((prev) => prev.filter((f) => f.id !== folderId));
        if (activeFolderId === folderId) {
          setActiveFolderId("all");
        }
        fetchPhotos(); // Refresh so photos belonging to deleted folder get updated locally
      } else {
        alert("删除文件夹失败");
      }
    } catch (e) {
      alert("网络异常，删除文件夹失败");
    }
  };

  // Move photos to folder
  const handleMovePhotos = async (folderId: string | null) => {
    if (selectedIds.length === 0 || !token) return;
    try {
      const res = await fetch("/api/photos/move", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ photoIds: selectedIds, folderId }),
      });
      if (res.ok) {
        // Update local state
        setPhotos((prev) =>
          prev.map((p) => {
            if (selectedIds.includes(p.id)) {
              return { ...p, folderId };
            }
            return p;
          })
        );
        setSelectedIds([]);
        setIsMoveFolderOpen(false);
        alert("成功移动选中的图片！");
      } else {
        const err = await res.json();
        alert(err.error || "移动图片失败");
      }
    } catch (e) {
      alert("网络异常，移动图片失败");
    }
  };

  // Delete a single photo
  const handleDeletePhoto = async (id: string) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/photos/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setPhotos((prev) => prev.filter((p) => p.id !== id));
        setSelectedIds((prev) => prev.filter((x) => x !== id));
        if (activePhotoIdx !== null && filteredPhotos[activePhotoIdx]?.id === id) {
          setActivePhotoIdx(null);
        }
      } else {
        alert("删除失败，请重试");
      }
    } catch (e) {
      alert("网络错误，删除失败");
    }
  };

  // Delete multiple photos in batch
  const handleBatchDelete = async () => {
    if (selectedIds.length === 0 || !token) return;
    if (
      !confirm(`确定要永久删除这 ${selectedIds.length} 张图片和对应的原图吗？此操作无法撤销。`)
    ) {
      return;
    }

    const idsToDelete = [...selectedIds];
    setSelectedIds([]);

    for (const id of idsToDelete) {
      try {
        await fetch(`/api/photos/${id}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        });
        setPhotos((prev) => prev.filter((p) => p.id !== id));
      } catch (e) {
        console.error(`Batch delete failed for ID ${id}:`, e);
      }
    }
    alert("批量删除已完成");
  };

  // Stagger queue downloads
  const handleBatchDownload = () => {
    if (selectedIds.length === 0 || !token) return;

    const selectedPhotos = photos.filter((p) => selectedIds.includes(p.id));
    setBatchDownloadingTotal(selectedPhotos.length);
    setBatchDownloadingCount(0);

    selectedPhotos.forEach((photo, idx) => {
      setTimeout(() => {
        const link = document.createElement("a");
        link.href = `/api/photos/${photo.id}/original?token=${token}&download=true`;
        link.download = photo.name;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        setBatchDownloadingCount((prev) => (prev !== null ? prev + 1 : 1));
      }, idx * 300);
    });

    setTimeout(() => {
      setBatchDownloadingCount(null);
    }, selectedPhotos.length * 300 + 1000);
  };

  // Toggle selection
  const toggleSelect = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  // Select all filtered photos
  const handleSelectAll = () => {
    const visibleIds = filteredPhotos.map((p) => p.id);
    const allSelected = visibleIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => [...new Set([...prev, ...visibleIds])]);
    }
  };

  // Quick stats
  const getTotalStorageUsed = () => {
    const totalBytes = photos.reduce((acc, p) => acc + p.size, 0);
    if (totalBytes === 0) return "0 MB";
    const mb = totalBytes / (1024 * 1024);
    if (mb < 1000) {
      return mb.toFixed(1) + " MB";
    }
    return (mb / 1024).toFixed(2) + " GB";
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  // Filter photos based on search and active folder filter
  const filteredPhotos = photos.filter((photo) => {
    const matchesSearch = photo.name.toLowerCase().includes(searchTerm.toLowerCase());
    if (!matchesSearch) return false;

    if (activeFolderId === "all") return true;
    if (activeFolderId === "root") return !photo.folderId;
    return photo.folderId === activeFolderId;
  });

  // Sort
  const sortedPhotos = [...filteredPhotos].sort((a, b) => {
    if (sortField === "uploadTimeDesc") {
      return new Date(b.uploadTime).getTime() - new Date(a.uploadTime).getTime();
    }
    if (sortField === "uploadTimeAsc") {
      return new Date(a.uploadTime).getTime() - new Date(b.uploadTime).getTime();
    }
    if (sortField === "nameAsc") {
      return a.name.localeCompare(b.name, "zh");
    }
    if (sortField === "nameDesc") {
      return b.name.localeCompare(a.name, "zh");
    }
    if (sortField === "sizeDesc") {
      return b.size - a.size;
    }
    if (sortField === "sizeAsc") {
      return a.size - b.size;
    }
    return 0;
  });

  // Count photos in folders
  const getPhotoCountInFolder = (folderId: string | "all" | "root") => {
    if (folderId === "all") return photos.length;
    if (folderId === "root") return photos.filter((p) => !p.folderId).length;
    return photos.filter((p) => p.folderId === folderId).length;
  };

  // Group sorted photos by Date
  const groupPhotosByDate = (photosList: Photo[]) => {
    const groups: { [key: string]: Photo[] } = {};
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    photosList.forEach((photo) => {
      const uploadDate = new Date(photo.uploadTime);
      uploadDate.setHours(0, 0, 0, 0);

      let groupName = "";
      if (uploadDate.getTime() === today.getTime()) {
        groupName = "今天";
      } else if (uploadDate.getTime() === yesterday.getTime()) {
        groupName = "昨天";
      } else {
        const year = uploadDate.getFullYear();
        const month = String(uploadDate.getMonth() + 1).padStart(2, "0");
        const date = String(uploadDate.getDate()).padStart(2, "0");
        groupName = `${year}年${month}月${date}日`;
      }

      if (!groups[groupName]) {
        groups[groupName] = [];
      }
      groups[groupName].push(photo);
    });

    return groups;
  };

  const isChronologicalSort = sortField === "uploadTimeDesc" || sortField === "uploadTimeAsc";
  const photoGroups = groupPhotosByDate(sortedPhotos);

  if (!token) {
    return <LoginView onLoginSuccess={handleLoginSuccess} />;
  }

  if (isVerifying) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center font-sans">
        <Loader2 className="w-8 h-8 text-slate-900 animate-spin mb-4" />
        <span className="text-sm text-slate-500 font-medium">正在验证登录凭证...</span>
      </div>
    );
  }

  const activeFolderName =
    activeFolderId === "all"
      ? "所有图片"
      : activeFolderId === "root"
      ? "根目录 (未分类)"
      : folders.find((f) => f.id === activeFolderId)?.name || "存储分区";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans flex flex-col">
      {/* 1. Header / Navbar */}
      <header className="sticky top-0 bg-white/90 backdrop-blur-md border-b border-slate-200/80 z-30 px-4 md:px-8 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          {/* Mobile sidebar toggle */}
          <button
            onClick={() => setMobileSidebarOpen(true)}
            className="md:hidden p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 active:scale-95 transition-all"
            title="查看分类/文件夹"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="bg-slate-900 text-white p-2 rounded-xl shadow-sm">
            <Cloud className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <h1 className="text-sm md:text-base font-bold text-slate-900 tracking-tight flex items-center gap-1">
              相册网盘
              <span className="text-[9px] bg-slate-100 text-slate-600 border border-slate-200 font-semibold px-1.5 py-0.5 rounded-full uppercase tracking-wider font-mono">
                VAULT
              </span>
            </h1>
            <p className="text-[9px] text-slate-400 font-light font-mono mt-0.5 hidden sm:block">
              STORE_RAW_MEDIA_SPEED // PRIVATE_VAULT
            </p>
          </div>
        </div>

        {/* Disk stats & quick profile controls */}
        <div className="flex items-center gap-3 md:gap-6">
          <div className="hidden lg:flex flex-col text-right">
            <span className="text-xs font-semibold text-slate-900">
              已存储 {photos.length} 张原图
            </span>
            <span className="text-[10px] text-slate-400 font-medium">
              总体积: {getTotalStorageUsed()} / 不限容量
            </span>
          </div>

          <div className="h-6 w-px bg-slate-200 hidden lg:block"></div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsUploadOpen(true)}
              className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-3 py-2 rounded-xl shadow-md hover:shadow-lg transition-all flex items-center gap-1.5 active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>上传</span>
            </button>

            <button
              onClick={handleLogout}
              className="p-2 border border-slate-200 hover:bg-red-50 text-slate-500 hover:text-red-600 rounded-xl transition-all"
              title="退出登录"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* 2. Main Workspace Layout with Sidebar & Content */}
      <div className="max-w-7xl w-full mx-auto px-3 sm:px-6 md:px-8 py-5 flex-1 flex flex-col md:flex-row gap-6">
        
        {/* --- Sidebar Desktop (collapsible/fixed) --- */}
        <aside className="hidden md:flex w-64 shrink-0 flex-col gap-4">
          {/* Storage Information box */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">空间状态</h3>
            <div className="flex justify-between text-xs font-medium text-slate-800">
              <span>图片总量:</span>
              <span className="font-semibold">{photos.length} 张</span>
            </div>
            <div className="flex justify-between text-xs font-medium text-slate-800 mt-1">
              <span>原图体积:</span>
              <span className="font-semibold text-indigo-600">{getTotalStorageUsed()}</span>
            </div>
            <div className="mt-3 w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
              <div className="bg-indigo-600 h-full w-[12%]"></div>
            </div>
            <p className="text-[10px] text-slate-400 mt-1.5">私密存储，极速浏览缩略图</p>
          </div>

          {/* Folder List Sidebar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col flex-1 min-h-[400px]">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">相册文件夹</span>
              <button
                onClick={() => setIsCreateFolderOpen(true)}
                className="p-1 rounded-lg hover:bg-slate-100 text-indigo-600"
                title="新建文件夹"
              >
                <FolderPlus className="w-4.5 h-4.5" />
              </button>
            </div>

            {/* Folder categories */}
            <div className="flex-1 overflow-y-auto space-y-1 pr-1">
              {/* Category: All */}
              <button
                onClick={() => setActiveFolderId("all")}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                  activeFolderId === "all"
                    ? "bg-slate-900 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 shrink-0" />
                  <span>全部原图</span>
                </div>
                <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full ${
                  activeFolderId === "all" ? "bg-white/20" : "bg-slate-100 text-slate-500"
                }`}>
                  {getPhotoCountInFolder("all")}
                </span>
              </button>

              {/* Category: Root */}
              <button
                onClick={() => setActiveFolderId("root")}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                  activeFolderId === "root"
                    ? "bg-slate-900 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <div className="flex items-center gap-2">
                  <FolderClosed className="w-4 h-4 shrink-0" />
                  <span>根目录 (未分类)</span>
                </div>
                <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full ${
                  activeFolderId === "root" ? "bg-white/20" : "bg-slate-100 text-slate-500"
                }`}>
                  {getPhotoCountInFolder("root")}
                </span>
              </button>

              {/* Custom Folders list */}
              {folders.length > 0 && (
                <div className="my-2 border-t border-slate-100 pt-2 space-y-1">
                  {folders.map((folder) => {
                    const isActive = activeFolderId === folder.id;
                    return (
                      <button
                        key={folder.id}
                        onClick={() => setActiveFolderId(folder.id)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all group ${
                          isActive
                            ? "bg-indigo-600 text-white shadow-sm"
                            : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <Folder className="w-4 h-4 shrink-0 text-amber-500 group-hover:text-amber-600" />
                          <span className="truncate pr-2">{folder.name}</span>
                        </div>
                        
                        <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full ${
                            isActive ? "bg-white/25" : "bg-slate-100 text-slate-500"
                          }`}>
                            {getPhotoCountInFolder(folder.id)}
                          </span>
                          
                          <button
                            onClick={(e) => handleDeleteFolder(folder.id, e)}
                            className={`p-0.5 rounded opacity-0 group-hover:opacity-100 hover:bg-red-500 hover:text-white transition-all text-slate-400`}
                            title="删除此分类"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* --- Content Area --- */}
        <main className="flex-1 flex flex-col gap-5 min-w-0">
          
          {/* Mobile Category Carousel Navigation (Horizontal list for responsive view) */}
          <div className="md:hidden w-full overflow-x-auto scrollbar-none flex items-center gap-2 pb-2 -mx-1 px-1">
            <button
              onClick={() => setActiveFolderId("all")}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1 shrink-0 ${
                activeFolderId === "all" ? "bg-slate-900 text-white" : "bg-white text-slate-600 border border-slate-200"
              }`}
            >
              <span>全部</span>
              <span className="text-[10px] bg-slate-100 text-slate-500 px-1 rounded-full">{getPhotoCountInFolder("all")}</span>
            </button>

            <button
              onClick={() => setActiveFolderId("root")}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1 shrink-0 ${
                activeFolderId === "root" ? "bg-slate-900 text-white" : "bg-white text-slate-600 border border-slate-200"
              }`}
            >
              <span>根目录</span>
              <span className="text-[10px] bg-slate-100 text-slate-500 px-1 rounded-full">{getPhotoCountInFolder("root")}</span>
            </button>

            {folders.map((f) => (
              <button
                key={f.id}
                onClick={() => setActiveFolderId(f.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1 shrink-0 ${
                  activeFolderId === f.id ? "bg-indigo-600 text-white" : "bg-white text-slate-600 border border-slate-200"
                }`}
              >
                <span>{f.name}</span>
                <span className="text-[10px] bg-slate-100 text-slate-500 px-1 rounded-full">{getPhotoCountInFolder(f.id)}</span>
              </button>
            ))}

            <button
              onClick={() => setIsCreateFolderOpen(true)}
              className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-all flex items-center gap-1 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新建分类</span>
            </button>
          </div>

          {/* Filter and Control toolbar */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
            {/* Search */}
            <div className="relative w-full md:max-w-md">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <Search className="w-4 h-4" />
              </div>
              <input
                type="text"
                placeholder={`在“${activeFolderName}”中查找图片...`}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-slate-900 focus:border-transparent transition-all"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm("")}
                  className="absolute right-2 top-2 text-[10px] bg-slate-200 hover:bg-slate-300 text-slate-600 rounded px-1.5 py-0.5"
                >
                  清除
                </button>
              )}
            </div>

            {/* Filter options */}
            <div className="flex items-center justify-between w-full md:w-auto gap-3 shrink-0">
              {/* Sorting Select */}
              <div className="flex items-center gap-1.5 flex-1 md:flex-initial">
                <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={sortField}
                  onChange={(e) => setSortField(e.target.value as SortField)}
                  className="bg-slate-50 border border-slate-200 rounded-xl text-xs py-1.5 pl-2 pr-6 focus:outline-hidden focus:ring-2 focus:ring-slate-900 font-medium text-slate-700 flex-1 md:flex-initial"
                >
                  <option value="uploadTimeDesc">按时间：最新 ⬇</option>
                  <option value="uploadTimeAsc">按时间：最早 ⬆</option>
                  <option value="nameAsc">按名称：A - Z ⬆</option>
                  <option value="nameDesc">按名称：Z - A ⬇</option>
                  <option value="sizeDesc">按大小：从大到小 ⬇</option>
                  <option value="sizeAsc">按大小：从小到大 ⬆</option>
                </select>
              </div>

              {/* View Mode Switcher */}
              <div className="bg-slate-100 p-1 rounded-xl flex items-center gap-0.5 border border-slate-200/40">
                <button
                  onClick={() => setViewMode("grid")}
                  className={`p-1.5 rounded-lg transition-colors ${
                    viewMode === "grid" ? "bg-white shadow-xs text-slate-900" : "text-slate-400 hover:text-slate-600"
                  }`}
                  title="大图网格"
                >
                  <Grid className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setViewMode("small-grid")}
                  className={`p-1.5 rounded-lg transition-colors ${
                    viewMode === "small-grid" ? "bg-white shadow-xs text-slate-900" : "text-slate-400 hover:text-slate-600"
                  }`}
                  title="紧凑网格"
                >
                  <Layers className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setViewMode("list")}
                  className={`p-1.5 rounded-lg transition-colors ${
                    viewMode === "list" ? "bg-white shadow-xs text-slate-900" : "text-slate-400 hover:text-slate-600"
                  }`}
                  title="详细列表"
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Sync loading status */}
          {errorMsg && (
            <div className="p-4 bg-red-50 border border-red-100 rounded-2xl text-red-700 text-xs flex items-center gap-2 animate-fade-in">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
              <button onClick={() => fetchPhotos()} className="ml-auto underline font-semibold flex items-center gap-1 hover:text-red-800">
                <RefreshCw className="w-3.5 h-3.5" /> 重新加载
              </button>
            </div>
          )}

          {/* Photo Gallery Main Display */}
          {loadingPhotos ? (
            <div className="flex-1 flex flex-col justify-center items-center min-h-[300px] bg-white rounded-3xl border border-slate-200/60 p-12">
              <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mb-4" />
              <p className="text-xs text-slate-500 font-medium">正在加载媒体资源，请稍等...</p>
            </div>
          ) : photos.length === 0 ? (
            /* Empty State */
            <div className="flex-1 flex flex-col justify-center items-center min-h-[360px] bg-white rounded-3xl border border-slate-200 p-8 text-center">
              <div className="w-14 h-14 bg-slate-50 border border-slate-100 rounded-2xl flex items-center justify-center text-slate-400 shadow-xs mb-3">
                <FolderOpen className="w-7 h-7" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">相网盘空间空空如也</h3>
              <p className="text-xs text-slate-500 max-w-sm mt-1 leading-relaxed">
                这是您的个人私密原图备份相盘。支持保留全部 EXIF 属性（如快门、光圈、GPS），支持批量管理。
              </p>
              <button
                onClick={() => setIsUploadOpen(true)}
                className="mt-4 bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs px-4 py-2.5 rounded-xl shadow-md hover:shadow-lg transition-all flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>立即上传第一张图片</span>
              </button>
            </div>
          ) : filteredPhotos.length === 0 ? (
            /* No search results */
            <div className="flex-1 flex flex-col justify-center items-center min-h-[260px] bg-white rounded-3xl border border-slate-200 p-8 text-center">
              <p className="text-xs font-semibold text-slate-700">没有在“{activeFolderName}”中找到匹配图片</p>
              <p className="text-[11px] text-slate-400 mt-0.5">请尝试修改您的搜索关键词或上传新图片到此分类中</p>
              <div className="flex gap-2.5 mt-3 justify-center">
                <button
                  onClick={() => setSearchTerm("")}
                  className="border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium text-xs px-3.5 py-1.5 rounded-lg transition-all"
                >
                  清除搜索
                </button>
                <button
                  onClick={() => {
                    setIsUploadOpen(true);
                  }}
                  className="bg-slate-900 text-white font-medium text-xs px-3.5 py-1.5 rounded-lg transition-all"
                >
                  在此文件夹中上传
                </button>
              </div>
            </div>
          ) : (
            /* Real Grid View */
            <div className="flex-1 flex flex-col gap-6">
              {/* Select All Row */}
              <div className="flex items-center justify-between px-1 shrink-0">
                <button
                  onClick={handleSelectAll}
                  className="text-xs text-slate-600 hover:text-slate-950 font-medium flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 transition-all active:scale-95 hover:bg-slate-50"
                >
                  <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center transition-all ${
                    filteredPhotos.every((p) => selectedIds.includes(p.id))
                      ? "bg-slate-900 border-slate-900 text-white"
                      : "border-slate-300 bg-white"
                  }`}>
                    {filteredPhotos.every((p) => selectedIds.includes(p.id)) && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                  </div>
                  <span>全选本页 ({filteredPhotos.length} 张)</span>
                </button>

                {selectedIds.length > 0 && (
                  <button
                    onClick={() => setSelectedIds([])}
                    className="text-xs text-slate-500 hover:text-slate-800 font-medium transition-all hover:underline"
                  >
                    取消选择 ({selectedIds.length})
                  </button>
                )}
              </div>

              {/* Rendering list and grid view systems */}
              {viewMode === "list" ? (
                /* List View */
                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-100 text-slate-600 font-semibold uppercase tracking-wider text-[10px] select-none">
                          <th className="py-3 px-4 w-10">选择</th>
                          <th className="py-3 px-4">缩略图</th>
                          <th className="py-3 px-4">图片名称</th>
                          <th className="py-3 px-4">相机参数 (EXIF)</th>
                          <th className="py-3 px-4">大小</th>
                          <th className="py-3 px-4">上传时间</th>
                          <th className="py-3 px-4 text-right">操作</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium">
                        {sortedPhotos.map((photo, index) => {
                          const isSel = selectedIds.includes(photo.id);
                          const globalIdx = photos.findIndex((p) => p.id === photo.id);
                          return (
                            <tr
                              key={photo.id}
                              className={`hover:bg-slate-50/50 cursor-pointer transition-colors ${
                                isSel ? "bg-indigo-50/20" : ""
                              }`}
                              onClick={() => setActivePhotoIdx(globalIdx)}
                            >
                              <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                                <button
                                  onClick={(e) => toggleSelect(photo.id, e)}
                                  className={`w-4.5 h-4.5 rounded-lg border flex items-center justify-center transition-all ${
                                    isSel ? "bg-slate-900 border-slate-900 text-white" : "border-slate-300 bg-white hover:border-slate-400"
                                  }`}
                                >
                                  {isSel && <Check className="w-3.5 h-3.5 stroke-[3.5] text-indigo-400" />}
                                </button>
                              </td>
                              <td className="py-3 px-4">
                                <div className="w-10 h-10 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
                                  <img
                                    src={`/api/photos/${photo.id}/thumbnail?token=${token}`}
                                    alt="thumb"
                                    className="w-full h-full object-cover"
                                    referrerPolicy="no-referrer"
                                  />
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                <p className="font-semibold text-slate-800 line-clamp-1 hover:underline select-all">
                                  {photo.name}
                                </p>
                                <p className="text-[10px] text-slate-400 uppercase font-mono mt-0.5">{photo.type}</p>
                              </td>
                              <td className="py-3 px-4 text-slate-500 font-light">
                                {photo.exif?.model ? (
                                  <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded text-[10px] font-medium">
                                    {photo.exif.model}
                                  </span>
                                ) : (
                                  <span className="text-slate-400 text-[10px]">无 EXIF</span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-slate-600 font-mono">{formatBytes(photo.size)}</td>
                              <td className="py-3 px-4 text-slate-500 font-light">
                                {new Date(photo.uploadTime).toLocaleDateString()}
                              </td>
                              <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                                <div className="flex justify-end gap-1">
                                  <button
                                    onClick={() => setActivePhotoIdx(globalIdx)}
                                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                  <a
                                    href={`/api/photos/${photo.id}/original?token=${token}&download=true`}
                                    download={photo.name}
                                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                  </a>
                                  <button
                                    onClick={() => handleDeletePhoto(photo.id)}
                                    className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-600"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : isChronologicalSort ? (
                /* Grouped chronological grid view */
                <div className="flex flex-col gap-8">
                  {Object.keys(photoGroups).map((groupName) => (
                    <div key={groupName} className="space-y-3.5">
                      {/* Date Heading */}
                      <div className="flex items-center gap-2 border-b border-slate-200/60 pb-1.5">
                        <Calendar className="w-4 h-4 text-slate-400" />
                        <h2 className="text-xs font-bold text-slate-800 tracking-tight">{groupName}</h2>
                        <span className="text-[9px] font-bold text-slate-400 font-mono ml-1 bg-slate-100 px-1.5 py-0.5 rounded-full">
                          {photoGroups[groupName].length} 张照片
                        </span>
                      </div>

                      {/* Photo Grid */}
                      <div className={`grid gap-3.5 md:gap-4.5 ${
                        viewMode === "grid" 
                          ? "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5" 
                          : "grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7"
                      }`}>
                        {photoGroups[groupName].map((photo) => {
                          const globalIdx = photos.findIndex((p) => p.id === photo.id);
                          const isSel = selectedIds.includes(photo.id);
                          return (
                            <motion.div
                              key={photo.id}
                              initial={{ opacity: 0, scale: 0.95 }}
                              animate={{ opacity: 1, scale: 1 }}
                              className={`group relative bg-white border rounded-2xl overflow-hidden shadow-xs hover:shadow-md cursor-pointer select-none transition-all duration-150 ${
                                isSel ? "ring-2 ring-indigo-600 border-transparent bg-slate-50" : "border-slate-200"
                              }`}
                              onClick={() => setActivePhotoIdx(globalIdx)}
                            >
                              {/* Aspect Square Thumbnail Container */}
                              <div className="aspect-square w-full bg-slate-50 relative overflow-hidden">
                                <img
                                  src={`/api/photos/${photo.id}/thumbnail?token=${token}`}
                                  alt={photo.name}
                                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-103 pointer-events-none"
                                  referrerPolicy="no-referrer"
                                />

                                {/* Multi-select Checkbox Anchor */}
                                <div
                                  className={`absolute top-2 left-2 z-10 p-1 rounded-lg transition-opacity duration-150 ${
                                    isSel 
                                      ? "bg-slate-900 text-white opacity-100" 
                                      : "bg-black/30 hover:bg-black/50 text-white opacity-0 group-hover:opacity-100"
                                  }`}
                                  onClick={(e) => toggleSelect(photo.id, e)}
                                >
                                  <Check className="w-3.5 h-3.5 stroke-[4]" />
                                </div>

                                {/* Bottom parameter indicators (e.g. Model / Size tag) */}
                                {photo.exif?.model && viewMode === "grid" && (
                                  <div className="absolute bottom-2 left-2 bg-black/55 backdrop-blur-xs text-[8px] text-white/90 px-1.5 py-0.5 rounded font-medium select-none max-w-[85%] truncate">
                                    📸 {photo.exif.model}
                                  </div>
                                )}
                              </div>

                              {/* Label Details */}
                              {viewMode === "grid" && (
                                <div className="p-2.5 border-t border-slate-100">
                                  <h4 className="text-[11px] font-bold text-slate-800 line-clamp-1" title={photo.name}>
                                    {photo.name}
                                  </h4>
                                  <div className="flex items-center justify-between mt-1 text-[9px] text-slate-400">
                                    <span className="font-mono">{formatBytes(photo.size)}</span>
                                  </div>
                                </div>
                              )}
                            </motion.div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                /* Un-grouped sorted grids */
                <div className={`grid gap-3.5 md:gap-4.5 ${
                  viewMode === "grid" 
                    ? "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5" 
                    : "grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7"
                }`}>
                  {sortedPhotos.map((photo) => {
                    const globalIdx = photos.findIndex((p) => p.id === photo.id);
                    const isSel = selectedIds.includes(photo.id);
                    return (
                      <motion.div
                        key={photo.id}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className={`group relative bg-white border rounded-2xl overflow-hidden shadow-xs hover:shadow-md cursor-pointer select-none transition-all duration-150 ${
                          isSel ? "ring-2 ring-indigo-600 border-transparent bg-slate-50" : "border-slate-200"
                        }`}
                        onClick={() => setActivePhotoIdx(globalIdx)}
                      >
                        <div className="aspect-square w-full bg-slate-50 relative overflow-hidden">
                          <img
                            src={`/api/photos/${photo.id}/thumbnail?token=${token}`}
                            alt={photo.name}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-103 pointer-events-none"
                            referrerPolicy="no-referrer"
                          />

                          <div
                            className={`absolute top-2 left-2 z-10 p-1 rounded-lg transition-opacity duration-150 ${
                              isSel 
                                ? "bg-slate-900 text-white opacity-100" 
                                : "bg-black/30 hover:bg-black/50 text-white opacity-0 group-hover:opacity-100"
                            }`}
                            onClick={(e) => toggleSelect(photo.id, e)}
                          >
                            <Check className="w-3.5 h-3.5 stroke-[4]" />
                          </div>
                        </div>

                        {viewMode === "grid" && (
                          <div className="p-2.5 border-t border-slate-100">
                            <h4 className="text-[11px] font-bold text-slate-800 line-clamp-1" title={photo.name}>
                              {photo.name}
                            </h4>
                            <div className="flex items-center justify-between mt-1 text-[9px] text-slate-400">
                              <span className="font-mono">{formatBytes(photo.size)}</span>
                            </div>
                          </div>
                        )}
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* 3. Batch Actions Floating Bottom Bar */}
      <AnimatePresence>
        {selectedIds.length > 0 && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 25 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white px-5 py-3.5 rounded-2xl shadow-2xl border border-slate-800/50 flex items-center justify-between gap-5 max-w-lg w-[92%]"
          >
            <div className="text-left shrink-0">
              <span className="text-[9px] uppercase font-bold tracking-wider text-indigo-400">批量操作</span>
              <p className="text-xs font-semibold text-slate-200 mt-0.5">已选 {selectedIds.length} 张原图</p>
            </div>

            <div className="h-6 w-px bg-slate-800 shrink-0"></div>

            <div className="flex items-center gap-1.5 flex-1 justify-end">
              {/* Batch Move to Folder */}
              <button
                onClick={() => setIsMoveFolderOpen(true)}
                className="bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold px-2.5 py-1.5 rounded-xl transition-all"
                title="分配文件夹"
              >
                📁 移至目录
              </button>

              {/* Batch Download */}
              <button
                onClick={handleBatchDownload}
                className="bg-white hover:bg-slate-100 text-slate-900 text-[11px] font-semibold px-2.5 py-1.5 rounded-xl transition-all flex items-center gap-0.5"
                title="打包原图下载"
              >
                <Download className="w-3 h-3" />
                <span>下载</span>
              </button>

              {/* Batch Delete */}
              <button
                onClick={handleBatchDelete}
                className="bg-red-950/60 hover:bg-red-900 text-red-400 hover:text-white border border-red-900/30 text-[11px] font-semibold px-2.5 py-1.5 rounded-xl transition-all flex items-center gap-0.5"
                title="批量永久删除"
              >
                <Trash2 className="w-3 h-3" />
                <span>删除</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 4. Batch Downloading Stagger Overlay UI */}
      {batchDownloadingCount !== null && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 shadow-2xl border border-slate-100 w-full max-w-sm text-center font-sans">
            <Loader2 className="w-8 h-8 text-slate-900 animate-spin mx-auto mb-4" />
            <h3 className="text-sm font-bold text-slate-900">正在打包多通道下载原图</h3>
            <p className="text-xs text-slate-500 mt-1">请保持浏览器窗口打开，正在按队列触发原始图片下载...</p>

            <div className="mt-4 space-y-1.5">
              <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden border border-slate-200/40">
                <div
                  className="bg-slate-900 h-full rounded-full transition-all duration-300"
                  style={{ width: `${Math.round((batchDownloadingCount / batchDownloadingTotal) * 100)}%` }}
                ></div>
              </div>
              <p className="text-[10px] font-mono font-bold text-slate-700">
                已触发: {batchDownloadingCount} / {batchDownloadingTotal} 张原始照片
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 5. Mobile Sidebar Menu Drawer Overlay */}
      <AnimatePresence>
        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-50 flex font-sans">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileSidebarOpen(false)}
              className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs"
            />

            {/* Panel */}
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", bounce: 0, duration: 0.3 }}
              className="relative w-72 max-w-[80vw] bg-white h-full shadow-2xl p-5 flex flex-col gap-4 z-10"
            >
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <FolderOpen className="w-5 h-5 text-indigo-600" />
                  <span className="text-sm font-bold text-slate-800">相册分类分区</span>
                </div>
                <button
                  onClick={() => setMobileSidebarOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Categorization list */}
              <div className="flex-1 overflow-y-auto space-y-1">
                <button
                  onClick={() => {
                    setActiveFolderId("all");
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold ${
                    activeFolderId === "all" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <span>🖼️ 全部原图</span>
                  <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-full font-mono">
                    {getPhotoCountInFolder("all")}
                  </span>
                </button>

                <button
                  onClick={() => {
                    setActiveFolderId("root");
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold ${
                    activeFolderId === "root" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <span>📁 根目录 (未分类)</span>
                  <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-full font-mono">
                    {getPhotoCountInFolder("root")}
                  </span>
                </button>

                <div className="h-px bg-slate-100 my-2"></div>

                {folders.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => {
                      setActiveFolderId(f.id);
                      setMobileSidebarOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold ${
                      activeFolderId === f.id ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <span className="truncate pr-2">📁 {f.name}</span>
                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-full font-mono">
                        {getPhotoCountInFolder(f.id)}
                      </span>
                      <button
                        onClick={(e) => {
                          handleDeleteFolder(f.id, e);
                          setMobileSidebarOpen(false);
                        }}
                        className="p-1 rounded text-red-500 bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </button>
                ))}
              </div>

              {/* Sidebar bottom */}
              <div className="pt-3 border-t border-slate-100">
                <button
                  onClick={() => {
                    setMobileSidebarOpen(false);
                    setIsCreateFolderOpen(true);
                  }}
                  className="w-full py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 border border-slate-200"
                >
                  <FolderPlus className="w-4 h-4 text-indigo-600" />
                  <span>新建相册分类</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 6. Move to Folder Popup Modal */}
      <AnimatePresence>
        {isMoveFolderOpen && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 font-sans">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl border border-slate-100 shadow-2xl w-full max-w-sm overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">选择移动目标分类</h3>
                  <p className="text-[10px] text-slate-400 mt-0.5">将选中的 {selectedIds.length} 张照片移动到：</p>
                </div>
                <button
                  onClick={() => setIsMoveFolderOpen(false)}
                  className="p-1.5 rounded-full hover:bg-slate-200 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4.5 h-4.5" />
                </button>
              </div>

              {/* Folder list to choose */}
              <div className="p-4 max-h-64 overflow-y-auto space-y-1 bg-slate-50/30">
                <button
                  onClick={() => handleMovePhotos(null)}
                  className="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-2 border border-slate-200 bg-white"
                >
                  <span>📁 根目录 (未分类)</span>
                </button>

                {folders.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => handleMovePhotos(f.id)}
                    className="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-2 border border-slate-200 bg-white"
                  >
                    <span>📁 {f.name}</span>
                  </button>
                ))}
              </div>

              <div className="px-4 py-3 border-t border-slate-100 bg-slate-50 text-right">
                <button
                  onClick={() => setIsMoveFolderOpen(false)}
                  className="px-3.5 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-medium text-xs rounded-xl"
                >
                  取消
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 7. Create Folder Input Modal */}
      <AnimatePresence>
        {isCreateFolderOpen && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 font-sans">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl border border-slate-100 shadow-2xl w-full max-w-sm overflow-hidden"
            >
              <form onSubmit={handleCreateFolder}>
                <div className="px-5 py-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
                  <h3 className="text-sm font-bold text-slate-900">新建相册分类/文件夹</h3>
                  <button
                    type="button"
                    onClick={() => setIsCreateFolderOpen(false)}
                    className="p-1 text-slate-400 hover:text-slate-600 rounded"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-5 space-y-4">
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-600">文件夹名称</label>
                    <input
                      type="text"
                      required
                      placeholder="例如: 旅游照片、家庭合影、工作备份..."
                      value={newFolderName}
                      onChange={(e) => setNewFolderName(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-indigo-600"
                    />
                  </div>
                </div>

                <div className="px-5 py-3 border-t border-slate-100 bg-slate-50 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsCreateFolderOpen(false)}
                    className="px-3.5 py-1.5 border border-slate-200 hover:bg-slate-100 text-slate-600 font-medium text-xs rounded-xl transition-all"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs rounded-xl transition-all shadow-sm"
                  >
                    确定创建
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 8. Batch Upload Modal */}
      <AnimatePresence>
        {isUploadOpen && (
          <UploadModal
            token={token}
            folders={folders}
            initialFolderId={activeFolderId !== "all" && activeFolderId !== "root" ? activeFolderId : null}
            onClose={() => setIsUploadOpen(false)}
            onUploadSuccess={() => fetchPhotos()}
          />
        )}
      </AnimatePresence>

      {/* 9. Lightbox / Detail Viewer Render */}
      {activePhotoIdx !== null && sortedPhotos[activePhotoIdx] && (
        <Lightbox
          photo={sortedPhotos[activePhotoIdx]}
          token={token}
          onClose={() => setActivePhotoIdx(null)}
          onPrev={() => setActivePhotoIdx((prev) => (prev !== null && prev > 0 ? prev - 1 : null))}
          onNext={() =>
            setActivePhotoIdx((prev) => (prev !== null && prev < sortedPhotos.length - 1 ? prev + 1 : null))
          }
          onDelete={handleDeletePhoto}
          hasPrev={activePhotoIdx > 0}
          hasNext={activePhotoIdx < sortedPhotos.length - 1}
        />
      )}
    </div>
  );
}
