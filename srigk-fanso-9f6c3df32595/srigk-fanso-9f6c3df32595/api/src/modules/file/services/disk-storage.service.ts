import { Injectable } from '@nestjs/common';
import {
  cpSync,
  existsSync, renameSync, unlinkSync, writeFileSync
} from 'node:fs';
import { getConfig } from 'src/kernel';
import { join } from 'node:path';
import { getFilePath, isUrl, toPosixPath } from 'src/kernel/helpers/string.helper';
import * as mkdirp from 'mkdirp';
import { uniq } from 'lodash';
import * as jwt from 'jsonwebtoken';
import { ObjectId } from 'mongodb';
import {
  IDeleteFileResponse, IFileUpload, IFileUploadResponse, IGetFileUrlOptions
} from '../interfaces';
import { AbstractStorage } from './abstract-storage';

/**
 * JWT use for hash / check auth for file, we can random this value
 */
export const JWT_FILE_SECRET = process.env.JWT_SECRET || 'ClwCF8oSDST5PLMVtjKOed5wNouDJ8JP';

export interface IGetSignedUrlOptions {
  source?: string;
  authenticated?: boolean;
  expiresIn?: number;
  fileId?: string | ObjectId;
  ip?: string;
  excludeHash?: boolean;
}

const encryptJwt = (options: IGetSignedUrlOptions) => {
  const {
    fileId = null,
    expiresIn = 60 * 60,
    ip = ''
  } = options || {};

  return jwt.sign(
    {
      fileId,
      ip
    },
    JWT_FILE_SECRET,
    { expiresIn }
  );
};

export const generateSignedUrlFromPath = (filePath: string, options?: IGetSignedUrlOptions) => {
  const {
    source = 'local',
    excludeHash
  } = options || {};
  const baseUrl = process.env.FILE_BASE_URL || process.env.BASE_URL || getConfig('app').baseUrl;
  if (source === 'local') {
    const newUrl = isUrl(filePath) ? new URL(filePath) : new URL(filePath, baseUrl);

    if (!excludeHash) {
      const hash = encryptJwt(options);
      newUrl.searchParams.delete('hash');
      newUrl.searchParams.append('hash', hash);
    }

    return {
      url: newUrl.href
    };
  }

  return {
    url: (isUrl(filePath) ? new URL(filePath) : new URL(filePath, baseUrl)).href
  };
};

/**
 * verify jwt from hash
 * @param dataToCompare Object fileId and ip to compare
 * @param hash
 */
export const verifyHash = (hash: string, dataToCompare?: Record<string, any>) => {
  try {
    const decodedTokens = jwt.verify(hash, JWT_FILE_SECRET);
    const compareObj = dataToCompare || {};
    const notMatch = Object.keys(compareObj).find((key) => compareObj[key] && !decodedTokens[key]);
    return !notMatch;
  } catch {
    return false;
  }
};

@Injectable()
export class DiskStorageService implements AbstractStorage {
  public async writeFile({
    fromFile,
    basePath,
    fileName,
    key,
    acl = 'public-read',
    body,
    rename = false,
    deleteOriginalFile = false
  }: IFileUpload): Promise<IFileUploadResponse> {
    const { publicDir } = getConfig('file');
    let fromAbsolutePath = fromFile;
    if (!body && !fromFile) fromAbsolutePath = join(basePath, fileName);
    const writeToFile = join(publicDir, key);
    const writeToDir = getFilePath(writeToFile);
    if (!existsSync(writeToDir)) mkdirp.sync(writeToDir); // create output dir, it is require to write file

    if (!body && !existsSync(fromAbsolutePath)) throw new Error(`File not found ${fromAbsolutePath}`);

    if (body) {
      // TODO - check if need to write with content type
      writeFileSync(writeToFile, body);
    } else if (rename) {
      // move file instead
      renameSync(fromAbsolutePath, writeToFile);
    } else {
      // copy file from original to new path
      cpSync(fromAbsolutePath, writeToFile);
    }

    if (deleteOriginalFile && existsSync(fromAbsolutePath)) unlinkSync(fromAbsolutePath);

    return {
      path: toPosixPath(key),
      absolutePath: toPosixPath(writeToFile),
      acl,
      key,
      engine: 'diskStorage'
    };
  }

  /**
   * delete physical file
   * @param key
   * @returns
   */
  async deleteFile(key: string) {
    let deleteFilePath = key;
    if (!existsSync(deleteFilePath)) {
      const { publicDir } = getConfig('file');

      deleteFilePath = join(publicDir, key);
    }

    if (!existsSync(deleteFilePath)) {
      return {
        success: false,
        error: 'Cannot find file!'
      };
    }

    unlinkSync(deleteFilePath);
    return {
      success: true
    };
  }

  async deleteFiles(keys: string[]): Promise<IDeleteFileResponse> {
    await uniq(keys).reduce(async (cb, key) => {
      await cb;
      await this.deleteFile(key);
      return Promise.resolve();
    }, Promise.resolve());

    // TODO - add more fields
    return {
      success: true
    };
  }

  async getFileUrl(key: string, options?: IGetFileUrlOptions): Promise<string> {
    const {
      authenticated,
      expiresIn
    } = options || {};

    const baseUrl = process.env.FILE_BASE_URL || getConfig('app').baseUrl;
    if (!authenticated) return new URL(key, baseUrl).href;

    // generate jwt and verify url
    return generateSignedUrlFromPath(key, {
      expiresIn
    }).url;
  }
}
