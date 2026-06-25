export interface ExifData {
  make?: string | null;
  model?: string | null;
  dateTime?: string | null;
  focalLength?: string | null;
  exposureTime?: string | null;
  fNumber?: string | null;
  iso?: string | null;
  lensModel?: string | null;
  software?: string | null;
  latitude?: string | null;
  longitude?: string | null;
}

export interface Folder {
  id: string;
  name: string;
  createdAt: string;
}

export interface Photo {
  id: string;
  name: string;
  size: number;
  type: string;
  originalFilename: string;
  thumbnailFilename: string;
  uploadTime: string;
  folderId?: string | null; // Belongs to folder ID or root (null/undefined)
  exif?: ExifData | null;
}

export interface UploadItem {
  id: string;
  file: File;
  name: string;
  size: number;
  progress: number;
  status: "idle" | "generating_thumbnail" | "uploading" | "completed" | "failed";
  error?: string;
  localPreviewUrl: string;
}

export type ViewMode = "grid" | "small-grid" | "list";

export type SortField = "uploadTimeDesc" | "uploadTimeAsc" | "nameAsc" | "nameDesc" | "sizeDesc" | "sizeAsc";
