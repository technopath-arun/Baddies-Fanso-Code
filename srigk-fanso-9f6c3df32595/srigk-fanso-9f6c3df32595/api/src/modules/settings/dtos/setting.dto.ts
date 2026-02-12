import { pick } from 'lodash';
import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';

export class SettingDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  key: string;

  @Expose()
  value: any;

  @Expose()
  oldValue?: any; // to compare

  @Expose()
  name: string;

  @Expose()
  description: string;

  @Expose()
  group: string;

  @Expose()
  public = false;

  @Expose()
  type = 'text';

  @Expose()
  visible = true;

  @Expose()
  meta: any;

  @Expose()
  extra: string;

  @Expose()
  autoload: boolean;

  @Expose()
  ordering: number;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  constructor(data?: Partial<SettingDto>) {
    data && Object.assign(this, pick(data, [
      '_id', 'key', 'value', 'oldValue', 'name', 'description', 'type', 'visible', 'public', 'meta', 'createdAt', 'updatedAt', 'extra',
      'autoload', 'ordering', 'group'
    ]));
  }

  public static fromModel(model) {
    if (!model) return null;
    return plainToInstance(SettingDto, typeof model.toObject === 'function' ? model.toObject() : model);
  }

  public getValue() {
    if (this.type === 'text' && !this.value) {
      return '';
    }

    return this.value;
  }
}
