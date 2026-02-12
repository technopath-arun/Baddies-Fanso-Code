import { join } from 'path';
import { StringHelper } from 'src/kernel';
import { cpus } from 'os';
import { spawn } from 'child_process';
import { getExt } from 'src/kernel/helpers/string.helper';
import { ConvertMp3ErrorException } from '../exceptions';
import { IConvertOptions, IConvertResponse } from './video.service';

export class AudioFileService {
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

  public async convert2Mp3(
    filePath: string,
    options = {} as IConvertOptions
  ): Promise<IConvertResponse> {
    // try {
    //   const fileName = `audio-${new Date().getTime()}.mp3`;
    //   const toPath = options.toPath || join(StringHelper.getFilePath(filePath), fileName);

    //   return new Promise((resolve, reject) => {
    //     // eslint-disable-next-line new-cap
    //     const command = new ffmpeg(filePath)
    //       // set target codec
    //       .audioCodec('libmp3lame')
    //       // .addOption('-vf', 'scale=2*trunc(iw/2):-2')
    //       .outputOptions('-strict -2')
    //       .on('end', () => resolve({
    //         fileName,
    //         toPath
    //       }))
    //       .on('error', reject)
    //       .toFormat('mp3');

    //     if (options.size) {
    //       command.size(options.size);
    //     }
    //     // save to file
    //     command.save(toPath);
    //   });
    // } catch (e) {
    //   throw new ConvertMp3ErrorException(e);
    // }
    try {
      const fileName = `${new Date().getTime()}_${StringHelper.getFileName(filePath, true)}.mp3`;
      const toPath = options.toPath || join(StringHelper.getFilePath(filePath), fileName);
      const threads = this.getThreadsLimit();
      // TODO - h264 just supports max 4k video
      return new Promise((resolve, reject) => {
        const outputOptions = `-vn -ar 44100 -ac 2 -b:a 192k -strict -2 -threads ${threads} -hide_banner`;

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
      throw new ConvertMp3ErrorException(e);
    }
  }

  /**
   * check if this audio support html5, we don't need to convert to h264 if any?
   * @param filePath
   * @returns
   */
  public async isSupportHtml5(filePath: string, meta: any) {
    // get file name
    const ext = getExt(filePath);
    if (!ext || !['.mp3', 'mp3', '.wav', 'wav', '.ogg', 'ogg'].includes(ext.toLocaleLowerCase())) return false;

    if (!meta?.streams?.length) return false;
    // Opus (Opus Interactive Audio Codec)
    const autoStream = meta.streams.find((s) => s.codec_type === 'audio');

    return ['aac', 'alac', 'arm', 'flac', 'g.711', 'g.722', 'mp3', 'opus', 'vorbis'].includes(autoStream.codec_name);
  }
}
