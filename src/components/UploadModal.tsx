import React, { useState, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, UploadCloud, FileImage, Trash2, Check, AlertCircle, Play, FolderClosed } from "lucide-react";
import { UploadItem, Folder } from "../types";

interface UploadModalProps {
  token: string;
  folders: Folder[];
  initialFolderId: string | null;
  onClose: () => void;
  onUploadSuccess: () => void;
}

// Client-side helper to generate thumbnail from uploaded original image
function generateThumbnail(file: File, maxWidth = 240, maxHeight = 240): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        // Calculate aspect-ratio scale
        if (width > height) {
          if (width > maxWidth) {
            height *= maxWidth / width;
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width *= maxHeight / height;
            height = maxHeight;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Could not get canvas 2D context"));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(blob);
            } else {
              reject(new Error("Could not generate thumbnail blob"));
            }
          },
          "image/jpeg",
          0.85
        );
      };
      img.onerror = () => reject(new Error("Failed to load image element"));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error("Failed to read image file"));
    reader.readAsDataURL(file);
  });
}

export default function UploadModal({ token, folders, initialFolderId, onClose, onUploadSuccess }: UploadModalProps) {
  const [queue, setQueue] = useState<UploadItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(initialFolderId);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Helper to format bytes
  const formatBytes = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  // Add files to queue
  const addFilesToQueue = (files: FileList) => {
    const validImageTypes = ["image/jpeg", "image/png", "image/gif", "image/webp", "image/svg+xml", "image/bmp"];
    const newItems: UploadItem[] = [];

    Array.from(files).forEach((file) => {
      if (!validImageTypes.includes(file.type)) return;
      if (queue.some((item) => item.file.name === file.name && item.file.size === file.size)) return;

      const localPreviewUrl = URL.createObjectURL(file);

      newItems.push({
        id: Math.random().toString(36).substring(2, 11),
        file,
        name: file.name,
        size: file.size,
        progress: 0,
        status: "idle",
        localPreviewUrl,
      });
    });

    if (newItems.length > 0) {
      setQueue((prev) => [...prev, ...newItems]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addFilesToQueue(e.dataTransfer.files);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      addFilesToQueue(e.target.files);
    }
  };

  const removeItem = (id: string) => {
    setQueue((prev) => {
      const item = prev.find((x) => x.id === id);
      if (item) {
        URL.revokeObjectURL(item.localPreviewUrl);
      }
      return prev.filter((x) => x.id !== id);
    });
  };

  const clearQueue = () => {
    if (uploading) return;
    queue.forEach((item) => URL.revokeObjectURL(item.localPreviewUrl));
    setQueue([]);
  };

  const startUpload = async () => {
    if (queue.length === 0 || uploading) return;

    const pendingItems = queue.filter((item) => item.status !== "completed");
    if (pendingItems.length === 0) return;

    setUploading(true);

    for (const item of pendingItems) {
      setQueue((prev) =>
        prev.map((q) => (q.id === item.id ? { ...q, status: "generating_thumbnail", progress: 10 } : q))
      );

      try {
        const thumbnailBlob = await generateThumbnail(item.file);

        setQueue((prev) => prev.map((q) => (q.id === item.id ? { ...q, status: "uploading", progress: 30 } : q)));

        const formData = new FormData();
        formData.append("original", item.file);

        const thumbFile = new File([thumbnailBlob], `thumb_${item.file.name}.jpg`, { type: "image/jpeg" });
        formData.append("thumbnail", thumbFile);
        formData.append("name", item.file.name);
        
        if (selectedFolderId) {
          formData.append("folderId", selectedFolderId);
        }

        const progressInterval = setInterval(() => {
          setQueue((prev) =>
            prev.map((q) => {
              if (q.id === item.id && q.status === "uploading" && q.progress < 90) {
                return { ...q, progress: q.progress + 15 };
              }
              return q;
            })
          );
        }, 150);

        const res = await fetch("/api/photos/upload", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData,
        });

        clearInterval(progressInterval);

        if (!res.ok) {
          const errMsg = await res.text();
          throw new Error(errMsg || "上传发生错误");
        }

        setQueue((prev) => prev.map((q) => (q.id === item.id ? { ...q, status: "completed", progress: 100 } : q)));
        onUploadSuccess();
      } catch (err: any) {
        console.error("Upload failed for item:", item.name, err);
        setQueue((prev) =>
          prev.map((q) => (q.id === item.id ? { ...q, status: "failed", error: err.message || "上传失败" } : q))
        );
      }
    }

    setUploading(false);
  };

  const totalFiles = queue.length;
  const completedFiles = queue.filter((x) => x.status === "completed").length;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 font-sans">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        transition={{ duration: 0.2 }}
        className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div>
            <h2 className="text-base font-semibold text-slate-900">批量上传原图</h2>
            <p className="text-xs text-slate-500 mt-0.5">支持批量拖拽多张图片。系统自动在本地压缩并生成极速缩略图。</p>
          </div>
          <button
            onClick={onClose}
            disabled={uploading}
            className="p-1.5 rounded-full hover:bg-slate-200 text-slate-400 hover:text-slate-600 transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1 flex flex-col gap-5">
          {/* Target Folder Selector */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg shrink-0">
                <FolderClosed className="w-4.5 h-4.5" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-800">目标存储文件夹</label>
                <p className="text-[11px] text-slate-400">所有在此批次上传的图片将被放入该文件夹中</p>
              </div>
            </div>
            <select
              value={selectedFolderId || ""}
              onChange={(e) => setSelectedFolderId(e.target.value || null)}
              disabled={uploading}
              className="px-3 py-1.5 bg-white border border-slate-200 text-slate-700 text-xs rounded-lg focus:outline-hidden focus:ring-2 focus:ring-slate-900 font-medium"
            >
              <option value="">📁 根目录 (Root)</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  📁 {f.name}
                </option>
              ))}
            </select>
          </div>

          {/* Drag & Drop Area */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => !uploading && fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center text-center transition-all cursor-pointer ${
              isDragging
                ? "border-slate-900 bg-slate-50/80 scale-[0.99]"
                : "border-slate-200 hover:border-slate-400 bg-slate-50/40 hover:bg-slate-50"
            } ${uploading ? "pointer-events-none opacity-50" : ""}`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileSelect}
              multiple
              accept="image/*"
              className="hidden"
            />
            <div className="w-12 h-12 bg-white rounded-xl shadow-sm border border-slate-100 flex items-center justify-center mb-3">
              <UploadCloud className="w-6 h-6 text-slate-600" />
            </div>
            <p className="text-sm font-medium text-slate-800">
              拖拽多张图片到这里，或者 <span className="text-indigo-600 hover:text-indigo-500 underline">浏览本地文件</span>
            </p>
            <p className="text-xs text-slate-400 mt-1.5">支持 PNG, JPG, JPEG, WEBP, GIF, SVG 等常见图片格式</p>
          </div>

          {/* Queue List */}
          {queue.length > 0 && (
            <div className="flex flex-col flex-1 min-h-[200px]">
              <div className="flex justify-between items-center mb-2.5">
                <span className="text-xs font-semibold text-slate-700">上传队列 ({queue.length})</span>
                {!uploading && (
                  <button
                    onClick={clearQueue}
                    className="text-xs text-red-600 hover:text-red-500 font-medium flex items-center gap-1 hover:underline"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> 清空队列
                  </button>
                )}
              </div>

              <div className="border border-slate-100 rounded-xl divide-y divide-slate-100 overflow-y-auto max-h-[260px] flex-1 bg-slate-50/20">
                <AnimatePresence initial={false}>
                  {queue.map((item) => (
                    <motion.div
                       key={item.id}
                       initial={{ opacity: 0, height: 0 }}
                       animate={{ opacity: 1, height: "auto" }}
                       exit={{ opacity: 0, height: 0 }}
                       className="p-3 flex items-center gap-3 hover:bg-slate-50/50 transition-colors"
                    >
                      {/* Local Preview */}
                      <div className="w-10 h-10 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 shrink-0 relative">
                        <img
                          src={item.localPreviewUrl}
                          alt="preview"
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </div>

                      {/* Info & Progress */}
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-center mb-1">
                          <p className="text-xs font-medium text-slate-800 truncate pr-4">{item.name}</p>
                          <span className="text-[10px] text-slate-400 shrink-0">{formatBytes(item.size)}</span>
                        </div>

                        {/* Progress Bar */}
                        {item.status === "uploading" || item.status === "generating_thumbnail" ? (
                          <div className="space-y-1">
                            <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                              <motion.div
                                className="bg-slate-900 h-full rounded-full"
                                initial={{ width: "0%" }}
                                animate={{ width: `${item.progress}%` }}
                                transition={{ duration: 0.1 }}
                              />
                            </div>
                            <p className="text-[9px] text-slate-500 font-medium">
                              {item.status === "generating_thumbnail" ? "正在压缩生成缩略图..." : `正在上传原图: ${item.progress}%`}
                            </p>
                          </div>
                        ) : item.status === "completed" ? (
                          <div className="flex items-center gap-1 text-emerald-600">
                            <Check className="w-3 h-3" />
                            <span className="text-[10px] font-medium">已成功上传原图</span>
                          </div>
                        ) : item.status === "failed" ? (
                          <div className="flex items-center gap-1 text-red-500">
                            <AlertCircle className="w-3 h-3 shrink-0" />
                            <span className="text-[10px] font-medium truncate max-w-[200px]">{item.error || "上传失败"}</span>
                          </div>
                        ) : (
                          <p className="text-[10px] text-slate-400 font-light">待上传</p>
                        )}
                      </div>

                      {/* Actions */}
                      {!uploading && item.status !== "completed" && (
                        <button
                          onClick={() => removeItem(item.id)}
                          className="p-1 rounded-full text-slate-400 hover:text-red-500 hover:bg-red-50 transition-all shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <div className="text-left">
            {uploading && (
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-slate-900 border-t-transparent rounded-full animate-spin"></div>
                <span className="text-xs text-slate-600 font-medium">正在按顺序安全上传图片... {completedFiles}/{totalFiles}</span>
              </div>
            )}
            {!uploading && queue.length > 0 && (
              <span className="text-xs text-slate-500">
                已选中 {totalFiles} 张图片，已完成 {completedFiles} 张。
              </span>
            )}
          </div>

          <div className="flex gap-2.5">
            <button
              onClick={onClose}
              disabled={uploading}
              className="px-4 py-2 border border-slate-200 hover:bg-slate-100 text-slate-600 font-medium text-xs rounded-xl transition-all disabled:opacity-50"
            >
              关闭
            </button>
            {queue.some((x) => x.status !== "completed") && (
              <button
                onClick={startUpload}
                disabled={uploading || queue.length === 0}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs rounded-xl transition-all shadow-md flex items-center gap-1.5 disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5 fill-current" /> 开始上传
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
