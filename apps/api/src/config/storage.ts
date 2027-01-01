import {
  CreateBucketCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutBucketPolicyCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { randomUUID } from "crypto";
import type { Readable } from "stream";
import { env } from "./env";

export const s3Client = new S3Client({
  endpoint: env.minio.endpoint,
  region: "us-east-1",
  forcePathStyle: true,
  credentials: {
    accessKeyId: env.minio.accessKey,
    secretAccessKey: env.minio.secretKey,
  },
});

function publicReadPolicy(bucket: string) {
  return JSON.stringify({
    Version: "2012-10-17",
    Statement: [
      {
        Effect: "Allow",
        Principal: { AWS: ["*"] },
        Action: ["s3:GetObject"],
        Resource: [`arn:aws:s3:::${bucket}/*`],
      },
    ],
  });
}

/** O que é de uma pessoa só: fotos enviadas e peças geradas. Sem leitura pública; sai apenas pela API, para a dona. */
const PRIVATE_BUCKET = `${env.minio.bucket}-privado`;

async function ensureBucket(bucket: string): Promise<void> {
  try {
    await s3Client.send(new HeadBucketCommand({ Bucket: bucket }));
  } catch {
    try {
      await s3Client.send(new CreateBucketCommand({ Bucket: bucket }));
    } catch (error) {
      console.warn(`Não foi possível criar/verificar o bucket ${bucket} do MinIO:`, (error as Error).message);
    }
  }
}

export async function ensureBucketExists(): Promise<void> {
  await Promise.all([ensureBucket(env.minio.bucket), ensureBucket(PRIVATE_BUCKET)]);
  try {
    await s3Client.send(
      new PutBucketPolicyCommand({ Bucket: env.minio.bucket, Policy: publicReadPolicy(env.minio.bucket) }),
    );
  } catch (error) {
    console.warn("Não foi possível aplicar a política pública do bucket:", (error as Error).message);
  }
}

async function uploadFile(
  buffer: Buffer,
  originalName: string,
  prefix: string,
  contentType: string,
): Promise<string> {
  const key = `${prefix}/${randomUUID()}-${originalName.replace(/\s+/g, "_")}`;
  await s3Client.send(
    new PutObjectCommand({
      Bucket: env.minio.bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    }),
  );
  return `${env.minio.publicEndpoint}/${env.minio.bucket}/${key}`;
}

export function uploadQuoteFile(buffer: Buffer, originalName: string): Promise<string> {
  return uploadFile(buffer, originalName, "quotes", "application/octet-stream");
}

export function uploadProductImage(buffer: Buffer, originalName: string, contentType: string): Promise<string> {
  return uploadFile(buffer, originalName, "products/images", contentType);
}

export function uploadProductVideo(buffer: Buffer, originalName: string, contentType: string): Promise<string> {
  return uploadFile(buffer, originalName, "products/videos", contentType);
}

export function uploadPersonalizationFont(buffer: Buffer, originalName: string): Promise<string> {
  return uploadFile(buffer, originalName, "personalization/fonts", "font/ttf");
}

export async function putPrivate(key: string, body: Buffer, contentType: string): Promise<void> {
  await s3Client.send(new PutObjectCommand({ Bucket: PRIVATE_BUCKET, Key: key, Body: body, ContentType: contentType }));
}

export async function getPrivate(key: string): Promise<{ body: Readable; size?: number; type?: string }> {
  const { Body, ContentLength, ContentType } = await s3Client.send(new GetObjectCommand({ Bucket: PRIVATE_BUCKET, Key: key }));
  return { body: Body as Readable, size: ContentLength, type: ContentType };
}

export async function readPrivate(key: string): Promise<Buffer> {
  const { Body } = await s3Client.send(new GetObjectCommand({ Bucket: PRIVATE_BUCKET, Key: key }));
  return Buffer.from(await Body!.transformToByteArray());
}

export async function deletePrivate(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  await s3Client.send(new DeleteObjectsCommand({ Bucket: PRIVATE_BUCKET, Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true } }));
}
