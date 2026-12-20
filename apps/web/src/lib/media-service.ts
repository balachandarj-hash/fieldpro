'use client';

import { doc, updateDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import type { JobPhoto, ServiceJob } from '@fieldpro/shared-models';
import {
  OperationType,
  getFirebaseDb,
  getFirebaseStorage,
  handleFirestoreError,
} from './firebase';

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB matching backend/storage/storage.rules
const MAX_PHOTOS_PER_PHASE = 5; // Matching firestore.rules isValidJobPhotoList5

/**
 * Compresses an uploaded image file to JPEG (max 1600px) using an offscreen Canvas
 * to save technician cellular bandwidth and stay well below Storage rules limits.
 */
export async function compressServicePhoto(
  file: File,
  maxDimension = 1600,
  quality = 0.78,
): Promise<Blob> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files (JPEG, PNG, WebP) are supported.');
  }

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Unable to initialize image compression canvas.');
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', quality),
  );
  if (!blob) {
    throw new Error('Image compression failed.');
  }
  if (blob.size > MAX_BYTES) {
    throw new Error('Compressed image still exceeds the 5 MB upload limit.');
  }
  return blob;
}

export async function uploadServiceJobPhoto(params: {
  job: ServiceJob;
  phase: 'before' | 'after';
  file: File;
  uid: string;
  caption?: string;
}): Promise<JobPhoto> {
  const existing = params.phase === 'before' ? params.job.beforePhotos : params.job.afterPhotos;
  if (existing.length >= MAX_PHOTOS_PER_PHASE) {
    throw new Error(`Maximum ${MAX_PHOTOS_PER_PHASE} ${params.phase} photos allowed per job.`);
  }

  const compressed = await compressServicePhoto(params.file);
  const stamp = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 6);
  const storagePath = `businesses/${params.job.businessId}/jobs/${params.job.jobId}/${params.phase}/${stamp}_${rand}.jpg`;

  const storageRef = ref(getFirebaseStorage(), storagePath);
  await uploadBytes(storageRef, compressed, {
    contentType: 'image/jpeg',
    customMetadata: {
      businessId: params.job.businessId,
      jobId: params.job.jobId,
      phase: params.phase,
    },
  });

  const photo: JobPhoto = {
    storagePath,
    caption: params.caption?.trim().slice(0, 200) || null,
    uploadedAt: new Date().toISOString(),
    uploadedByUid: params.uid,
  };

  const fieldName = params.phase === 'before' ? 'beforePhotos' : 'afterPhotos';
  try {
    await updateDoc(doc(getFirebaseDb(), 'jobs', params.job.jobId), {
      [fieldName]: [...existing, photo],
      updatedAt: new Date().toISOString(),
    });
    return photo;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `jobs/${params.job.jobId}`);
  }
}

export async function resolvePhotoUrl(storagePath: string): Promise<string> {
  return getDownloadURL(ref(getFirebaseStorage(), storagePath));
}
