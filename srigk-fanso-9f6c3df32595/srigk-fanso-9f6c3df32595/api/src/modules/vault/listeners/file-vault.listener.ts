import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { QueueEvent, QueueMessageService } from 'src/kernel';
import { EVENT } from 'src/kernel/constants';
import { FileDto } from 'src/modules/file';
import { REF_TYPE } from 'src/modules/file/constants';
import { FileService } from 'src/modules/file/services';
import { UserDto } from 'src/modules/user/dtos';
import { FILE_TO_VAULT_CHANNEL } from '../constants';
import { Vault, VaultDocument } from '../schemas';

const FILE_TO_VAULT_TOPIC = 'FILE_TO_VAULT_TOPIC';

interface VaultEventData {
  user: UserDto;
  file: FileDto;
}

@Injectable()
export class FileToVaultListener {
  constructor(
    @InjectModel(Vault.name) private readonly VaultModel: Model<VaultDocument>,
    @Inject(forwardRef(() => FileService))
    private readonly fileService: FileService,
    private readonly queueEventService: QueueMessageService
  ) {
    this.queueEventService.subscribe(
      FILE_TO_VAULT_CHANNEL,
      FILE_TO_VAULT_TOPIC,
      this.handler.bind(this)
    );
  }

  public async handler(e: QueueEvent<Record<string, any>>) {
    const event = e.data;
    if (![EVENT.CREATED].includes(event.eventName)) {
      return;
    }
    const { user, file }: VaultEventData = event.data;

    const payload = {
      fromSource: user.isPerformer ? 'performer' : 'user',
      fromSourceId: user._id,
      fileId: file._id,
      type: file?.mimeType.includes('image') ? 'image' : 'video',
      hash: file.hash
    } as any;

    const vault = await this.VaultModel.findOneAndUpdate(
      payload,
      {
        $set: {
          ...payload,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      },
      {
        new: true,
        upsert: true
      }
    );
    await this.fileService.addRef(
      file._id,
      {
        itemType: REF_TYPE.VAULT,
        itemId: vault._id
      }
    );
  }
}
