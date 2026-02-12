import { spawn } from 'child_process';
import { join } from 'path';
import { cpus } from 'os';
import * as ffmpeg from 'fluent-ffmpeg';
import { StringHelper } from 'src/kernel';
import { getExt } from 'src/kernel/helpers/string.helper';
import { ConvertMp4ErrorException } from '../exceptions';

export interface IConvertOptions {
  toPath?: string;
  size?: string; // https://github.com/fluent-ffmpeg/node-fluent-ffmpeg#video-frame-size-options
}

export interface IConvertResponse {
  fileName: string;
  toPath: string;
}

export class FileVideoService {
  // limit threads of
  private getThreadsLimit() {
    const cpuCount = cpus().length;
    const defaultNum = Math.ceil(cpuCount / 2);

    if (process.env.FFMPEG_CPU_LIMIT) {
      const num = parseInt(process.env.FFMPEG_CPU_LIMIT, 10);
      if (num > cpuCount) return defaultNum;
      if (num < 1) return 1;
    }
    return defaultNum;
  }

  public async convert2Mp4(
    filePath: string,
    options = {} as IConvertOptions
  ): Promise<IConvertResponse> {
    try {
      const fileName = `${new Date().getTime()}_${StringHelper.getFileName(filePath, true)}.mp4`;
      const toPath = options.toPath || join(StringHelper.getFilePath(filePath), fileName);
      const threads = this.getThreadsLimit();
      // TODO - h264 just supports max 4k video
      return new Promise((resolve, reject) => {
        let outputOptions = `-vcodec libx264 -pix_fmt yuv420p -profile:v baseline -level 3.1 -movflags +faststart -strict experimental -preset fast -threads ${threads} -crf 23 -hide_banner`;

        if (options.size) {
          const sizes = options.size.split('x');
          const width = sizes[0];
          // retain aspect ratio just give height as -1 and it will automatically resize based on the width
          const height = '-1'; // sizes.length > 1 ? sizes[1] : '-1  ';
          outputOptions += ` -vf scale="${width}:${height}"`;
        }

        const q = `ffmpeg -i ${filePath} ${outputOptions} ${toPath}`;
        // use spawn, avoid exception buffer when it is more than 200KB
        const command = spawn(q, [], {
          shell: true,
          // stdin, stdout, stderr
          stdio: ['ignore', 'ignore', 'pipe']
        });
        let e = '';
        command.stderr.on('data', (data) => {
          e += data;
        });
        command.on('exit', (code) => {
          if (!code) {
            resolve({
              fileName,
              toPath
            });
            return;
          }
          reject(new Error(e));
        });
      });
    } catch (e) {
      throw new ConvertMp4ErrorException(e);
    }
  }

  public async getMetaData(filePath: string): Promise<any> {
    return new Promise((resolve, reject) => {
      ffmpeg.ffprobe(filePath, (err, metadata) => {
        if (err) {
          return reject(err);
        }
        return resolve(metadata);
      });
    });
  }

  public async createThumbs(filePath: string, options: {
    toFolder: string;
    count?: number;
    size?: string;
  }): Promise<string[]> {
    let thumbs = [];
    // eslint-disable-next-line new-cap
    return new Promise((resolve, reject) => {
      // eslint-disable-next-line new-cap
      new ffmpeg(filePath)
        .on('filenames', (filenames) => {
          thumbs = filenames;
        })
        .on('end', () => resolve(thumbs))
        .on('error', reject)
        .screenshot({
          folder: options.toFolder,
          filename: `thumb-${new Date().getTime()}-%s.webp`,
          count: options.count || 3,
          size: options.size || '480x?'
        });
    });
  }

  /**
   * check if this video support html5, we don't need to convert to h264 if any?
   * @param filePath
   * @returns
   */
  public async isSupportHtml5(filePath: string) {
    // get file name
    const ext = getExt(filePath);
    if (!ext || !['.mp4', 'mp4', '.webm', 'webm', '.ogg', 'ogg'].includes(ext.toLocaleLowerCase())) return false;

    const meta = await this.getMetaData(filePath);
    if (!meta?.streams?.length) return false;
    const videoStream = meta.streams.find((s) => s.codec_type === 'video');

    // TODO - check if pix_fmt: 'yuv420p'
    return ['h264', 'vp8'].includes(videoStream.codec_name);
  }
}
