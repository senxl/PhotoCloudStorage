import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  ChevronLeft,
  ChevronRight,
  Download,
  Trash2,
  Calendar,
  FileType,
  Info,
  Image as ImageIcon,
  Camera,
  Cpu,
  Eye,
  Compass,
  MapPin,
  Clock,
  ExternalLink
} from "lucide-react";
import { Photo } from "../types";

interface LightboxProps {
  photo: Photo;
  token: string;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onDelete: (id: string) => void;
  hasPrev: boolean;
  hasNext: boolean;
}

export default function Lightbox({
  photo,
  token,
  onClose,
  onPrev,
  onNext,
  onDelete,
  hasPrev,
  hasNext,
}: LightboxProps) {
  const [originalLoaded, setOriginalLoaded] = useState(false);
  const [resolution, setResolution] = useState<string>("正在计算...");
  const [showMeta, setShowMeta] = useState(true);

  // Automatically adjust sidebar on small screens initially
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 768) {
        setShowMeta(false); // Hide on mobile by default to maximize picture space
      } else {
        setShowMeta(true);
      }
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Reset states when photo changes
  useEffect(() => {
    setOriginalLoaded(false);
    setResolution("正在计算...");

    const img = new Image();
    img.src = `/api/photos/${photo.id}/original?token=${token}`;
    img.onload = () => {
      setOriginalLoaded(true);
      setResolution(`${img.naturalWidth} x ${img.naturalHeight} 像素`);
    };
    img.onerror = () => {
      setResolution("无法加载尺寸");
    };
  }, [photo, token]);

  // Handle keyboard events
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowLeft" && hasPrev) {
        onPrev();
      } else if (e.key === "ArrowRight" && hasNext) {
        onNext();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose, onPrev, onNext, hasPrev, hasNext]);

  // Format bytes helper
  const formatBytes = (bytes: number) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  // Format date helper
  const formatDate = (isoStr: string) => {
    try {
      const d = new Date(isoStr);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    } catch {
      return isoStr;
    }
  };

  const originalUrl = `/api/photos/${photo.id}/original?token=${token}`;
  const thumbnailUrl = `/api/photos/${photo.id}/thumbnail?token=${token}`;
  const hasExif = photo.exif && Object.values(photo.exif).some(val => val !== null && val !== undefined);

  return (
    <div className="fixed inset-0 bg-slate-950/98 backdrop-blur-xs flex flex-col md:flex-row z-50 overflow-hidden font-sans select-none">
      {/* Main Image Area */}
      <div className="flex-1 relative flex items-center justify-center p-4 min-h-0 bg-slate-950">
        {/* Navigation - Prev */}
        {hasPrev && (
          <button
            onClick={onPrev}
            className="absolute left-4 z-10 p-2.5 sm:p-3 rounded-full bg-slate-900/60 hover:bg-slate-800 text-white hover:scale-105 transition-all focus:outline-none focus:ring-1 focus:ring-white border border-white/10"
          >
            <ChevronLeft className="w-5.5 h-5.5" />
          </button>
        )}

        {/* Navigation - Next */}
        {hasNext && (
          <button
            onClick={onNext}
            className="absolute right-4 z-10 p-2.5 sm:p-3 rounded-full bg-slate-900/60 hover:bg-slate-800 text-white hover:scale-105 transition-all focus:outline-none focus:ring-1 focus:ring-white border border-white/10"
          >
            <ChevronRight className="w-5.5 h-5.5" />
          </button>
        )}

        {/* Image Containers */}
        <div className="relative w-full h-full max-w-5xl max-h-[85vh] flex items-center justify-center">
          {!originalLoaded && (
            <img
              src={thumbnailUrl}
              alt="placeholder blur"
              className="absolute max-w-full max-h-full object-contain filter blur-md opacity-50 select-none pointer-events-none"
              referrerPolicy="no-referrer"
            />
          )}

          <motion.img
            key={photo.id}
            initial={{ opacity: 0.8, scale: 0.98 }}
            animate={{ opacity: originalLoaded ? 1 : 0.8, scale: 1 }}
            transition={{ duration: 0.2 }}
            src={originalLoaded ? originalUrl : thumbnailUrl}
            alt={photo.name}
            className={`max-w-full max-h-full object-contain shadow-2xl transition-all duration-300 ${
              originalLoaded ? "" : "opacity-75"
            }`}
            referrerPolicy="no-referrer"
          />

          {!originalLoaded && (
            <div className="absolute inset-0 flex flex-col gap-2 items-center justify-center bg-slate-950/40">
              <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
              <span className="text-[10px] text-white/70 font-mono tracking-wider">正在加载超清原图...</span>
            </div>
          )}
        </div>

        {/* Top Control Bar overlay */}
        <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-10">
          <button
            onClick={() => setShowMeta(!showMeta)}
            className="p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-800 text-white border border-white/10 focus:outline-none flex items-center gap-1.5 text-xs font-medium transition-all"
          >
            <Info className="w-4 h-4" />
            <span>{showMeta ? "隐藏参数" : "EXIF 信息"}</span>
          </button>

          <button
            onClick={onClose}
            className="p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-800 text-white border border-white/10 focus:outline-none transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Metadata Detail Sidebar */}
      <AnimatePresence>
        {showMeta && (
          <motion.div
            initial={{ opacity: 0, x: 50, width: 0 }}
            animate={{ opacity: 1, x: 0, width: window.innerWidth < 768 ? "100%" : "340px" }}
            exit={{ opacity: 0, x: 50, width: 0 }}
            transition={{ duration: 0.2 }}
            className="bg-slate-900 text-white border-l border-slate-800 shrink-0 flex flex-col overflow-hidden h-full md:max-h-screen z-20 w-full md:w-85 absolute md:relative inset-x-0 bottom-0 md:inset-auto h-[60vh] md:h-full"
          >
            {/* Header */}
            <div className="p-5 border-b border-slate-800 bg-slate-950/40 flex justify-between items-center shrink-0">
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-400">图片属性</span>
                <h2 className="text-sm font-semibold text-white mt-1 break-all select-text selection:bg-indigo-600 line-clamp-1">
                  {photo.name}
                </h2>
              </div>
              <button
                onClick={() => setShowMeta(false)}
                className="md:hidden p-1 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Attributes Body */}
            <div className="p-5 flex-1 overflow-y-auto space-y-6 select-text scrollbar-thin scrollbar-thumb-slate-800">
              {/* File Info Section */}
              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">文件基本属性</h3>
                
                {/* Size Card */}
                <div className="bg-slate-950/30 rounded-xl p-3 border border-slate-800/60 flex items-center gap-3">
                  <div className="p-2 bg-indigo-500/10 rounded-lg text-indigo-400 shrink-0">
                    <ImageIcon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] text-slate-400 font-light">文件大小</p>
                    <p className="text-xs font-semibold text-slate-200 mt-0.5">{formatBytes(photo.size)}</p>
                  </div>
                </div>

                <div className="bg-slate-950/30 rounded-xl p-4 border border-slate-800/60 space-y-3 text-xs">
                  <div className="flex items-start gap-3">
                    <Calendar className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-slate-400 font-light text-[10px]">上传时间</p>
                      <p className="font-medium text-slate-200 mt-0.5">{formatDate(photo.uploadTime)}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <FileType className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-slate-400 font-light text-[10px]">格式类型</p>
                      <p className="font-medium text-slate-200 mt-0.5 uppercase">{photo.type || "UNKNOWN"}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="w-4 h-4 border border-slate-400 rounded flex items-center justify-center text-[8px] font-bold text-slate-400 mt-0.5 shrink-0">
                      PX
                    </div>
                    <div>
                      <p className="text-slate-400 font-light text-[10px]">原始分辨率</p>
                      <p className="font-medium text-slate-200 mt-0.5">{resolution}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* EXIF Info Section */}
              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">相机拍摄参数 (EXIF)</h3>
                
                {hasExif ? (
                  <div className="bg-slate-950/30 rounded-xl p-4 border border-slate-800/60 space-y-4 text-xs">
                    {/* Camera Make & Model */}
                    {(photo.exif?.make || photo.exif?.model) && (
                      <div className="flex items-start gap-3">
                        <Camera className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-slate-400 font-light text-[10px]">相机品牌与型号</p>
                          <p className="font-medium text-slate-200 mt-0.5">
                            {photo.exif.make ? `${photo.exif.make} ` : ""}
                            {photo.exif.model || ""}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Lens Model */}
                    {photo.exif?.lensModel && (
                      <div className="flex items-start gap-3">
                        <Eye className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-slate-400 font-light text-[10px]">镜头型号</p>
                          <p className="font-medium text-slate-200 mt-0.5 break-all">{photo.exif.lensModel}</p>
                        </div>
                      </div>
                    )}

                    {/* Photographic parameter grid */}
                    <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-800/60">
                      {photo.exif?.fNumber && (
                        <div>
                          <p className="text-slate-400 font-light text-[10px]">光圈值</p>
                          <p className="font-semibold text-slate-200 mt-0.5">
                            {typeof photo.exif.fNumber === "number" || !photo.exif.fNumber.startsWith("f") ? "f/" : ""}
                            {photo.exif.fNumber}
                          </p>
                        </div>
                      )}
                      
                      {photo.exif?.exposureTime && (
                        <div>
                          <p className="text-slate-400 font-light text-[10px]">快门速度</p>
                          <p className="font-semibold text-slate-200 mt-0.5">{photo.exif.exposureTime} 秒</p>
                        </div>
                      )}

                      {photo.exif?.iso && (
                        <div>
                          <p className="text-slate-400 font-light text-[10px]">感光度 (ISO)</p>
                          <p className="font-semibold text-slate-200 mt-0.5">ISO {photo.exif.iso}</p>
                        </div>
                      )}

                      {photo.exif?.focalLength && (
                        <div>
                          <p className="text-slate-400 font-light text-[10px]">焦距</p>
                          <p className="font-semibold text-slate-200 mt-0.5">
                            {photo.exif.focalLength}
                            {typeof photo.exif.focalLength === "number" || !photo.exif.focalLength.endsWith("m") ? " mm" : ""}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* DateTime Original */}
                    {photo.exif?.dateTime && (
                      <div className="flex items-start gap-3 pt-2 border-t border-slate-800/60">
                        <Clock className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-slate-400 font-light text-[10px]">照片拍摄时间</p>
                          <p className="font-medium text-slate-200 mt-0.5">{photo.exif.dateTime}</p>
                        </div>
                      </div>
                    )}

                    {/* Software */}
                    {photo.exif?.software && (
                      <div className="flex items-start gap-3 pt-2 border-t border-slate-800/60">
                        <Cpu className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-slate-400 font-light text-[10px]">处理软件</p>
                          <p className="font-medium text-slate-200 mt-0.5">{photo.exif.software}</p>
                        </div>
                      </div>
                    )}

                    {/* GPS Coordinates */}
                    {(photo.exif?.latitude || photo.exif?.longitude) && (
                      <div className="flex items-start gap-3 pt-2 border-t border-slate-800/60">
                        <MapPin className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <p className="text-slate-400 font-light text-[10px]">地理定位 (GPS)</p>
                          <p className="font-medium text-slate-200 mt-0.5 text-xs truncate">
                            纬度: {photo.exif.latitude}
                          </p>
                          <p className="font-medium text-slate-200 mt-0.5 text-xs truncate">
                            经度: {photo.exif.longitude}
                          </p>
                          <a
                            href={`https://www.google.com/maps/search/?api=1&query=${photo.exif.latitude},${photo.exif.longitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 flex items-center gap-1 text-[10px] text-indigo-400 hover:text-indigo-300 transition-colors"
                          >
                            <span>在 Google 地图上查看</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-slate-950/20 rounded-xl p-4 border border-slate-800/40 text-center">
                    <Compass className="w-8 h-8 text-slate-600 mx-auto mb-2 font-light" />
                    <p className="text-xs text-slate-400">该图片不包含完整的拍摄参数 (EXIF 信息)</p>
                    <p className="text-[10px] text-slate-500 mt-1">一般由网络下载、微信转发或经过压缩处理的图片不含此信息。</p>
                  </div>
                )}
              </div>
            </div>

            {/* Action Bar footer */}
            <div className="p-4 border-t border-slate-800 bg-slate-950/60 flex gap-2.5 shrink-0">
              <a
                href={`/api/photos/${photo.id}/original?token=${token}&download=true`}
                download={photo.name}
                className="flex-1 bg-white hover:bg-slate-100 text-slate-900 font-medium py-2 px-3 rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 shadow-md hover:scale-[1.01] active:scale-100"
              >
                <Download className="w-3.5 h-3.5" />
                <span>下载原图</span>
              </a>

              <button
                onClick={() => {
                  if (confirm("确定要永久从网盘删除这张图片和原图吗？此操作无法撤销。")) {
                    onDelete(photo.id);
                  }
                }}
                className="p-2 bg-red-950/50 hover:bg-red-900/60 text-red-400 hover:text-red-300 border border-red-900/30 hover:border-red-800 rounded-xl transition-all hover:scale-[1.01] active:scale-100"
                title="删除图片"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
