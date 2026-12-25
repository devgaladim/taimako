import {
  BadRequestException, Injectable, Logger, ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import * as fs from 'fs/promises';
import * as path from 'path';
import { randomUUID as uuid } from 'crypto';

/**
 * Deux backends possibles :
 *  - "local"  → écrit dans ./uploads (dev)
 *  - "s3"     → n'importe quel S3 compatible (Cloudflare R2, Scaleway, AWS, MinIO, ...)
 *
 * Retourne toujours une URL publique utilisable directement dans un <img src>.
 */
/** Type réel du fichier d'après ses premiers octets (le nom et le type envoyés ne sont pas fiables). */
export function sniffImage(b: Buffer): { ext: string; mime: string } | null {
  if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return { ext: '.jpg', mime: 'image/jpeg' };
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { ext: '.png', mime: 'image/png' };
  }
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') {
    return { ext: '.webp', mime: 'image/webp' };
  }
  return null;
}

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly driver: 'local' | 's3';
  private readonly s3: S3Client | null = null;
  private readonly bucket: string;
  private readonly publicUrl: string;
  private readonly localDir = path.resolve(process.cwd(), 'uploads');

  constructor(private readonly config: ConfigService) {
    this.driver = config.get('storage.driver') as any;
    if (this.driver === 's3') {
      const s3 = config.get('storage.s3') as any;
      this.s3 = new S3Client({
        region: s3.region,
        endpoint: s3.endpoint,
        credentials: { accessKeyId: s3.accessKeyId, secretAccessKey: s3.secretAccessKey },
        forcePathStyle: true,  // requis pour R2, MinIO, Scaleway
      });
      this.bucket = s3.bucket;
      this.publicUrl = s3.publicUrl?.replace(/\/$/, '') ?? '';
    }
  }

  /**
   * @param folder   ex: "campaigns/covers", "kyc"
   * @param file     Multer file (buffer en mémoire)
   */
  async upload(folder: string, file: Express.Multer.File): Promise<string> {
    if (!file) throw new Error('Fichier requis');
    const type = sniffImage(file.buffer);
    if (!type) throw new BadRequestException('Image JPEG, PNG ou WebP attendue.');
    if (this.driver === 's3' && !(this.publicUrl && this.config.get('storage.s3.accessKeyId'))) {
      throw new ServiceUnavailableException('L’envoi d’images n’est pas encore configuré.');
    }
    const ext = type.ext;
    const key = `${folder}/${new Date().getFullYear()}/${uuid()}${ext}`;

    if (this.driver === 's3') {
      await this.s3!.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Body: file.buffer,
          ContentType: type.mime,
          // Note : R2 ne supporte pas ACL, la visibilité est gérée au niveau bucket.
        }),
      );
      return `${this.publicUrl}/${key}`;
    }

    // Local dev
    const full = path.join(this.localDir, key);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, file.buffer);
    const base = this.config.get<string>('publicBaseUrl');
    return `${base}/uploads/${key}`;
  }
}
