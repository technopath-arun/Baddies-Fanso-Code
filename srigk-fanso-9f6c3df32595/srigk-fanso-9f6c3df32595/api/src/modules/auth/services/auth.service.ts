import * as crypto from 'crypto';
import {
  Injectable, Inject, forwardRef
} from '@nestjs/common';
import { FilterQuery, Model } from 'mongoose';
import { UserService } from 'src/modules/user/services';
import { PerformerService } from 'src/modules/performer/services';
import { SettingService } from 'src/modules/settings';
import {
  StringHelper, EntityNotFoundException, getConfig
} from 'src/kernel';
import { InjectModel } from '@nestjs/mongoose';
import { MailerService } from 'src/modules/mailer';
import { SETTING_KEYS } from 'src/modules/settings/constants';
import { randomString } from 'src/kernel/helpers/string.helper';
import * as moment from 'moment';
import { ObjectId } from 'mongodb';
import { AuthCreateDto, AuthDto, ForgotDto } from '../dtos';
import {
  Auth,
  AuthSession,
  Forgot,
  Verification
} from '../schemas';
import { EmailVerificationPayload } from '../payloads';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(Verification.name) private readonly VerificationModel: Model<Verification>,
    @InjectModel(Auth.name) private readonly AuthModel: Model<Auth>,
    @InjectModel(Forgot.name) private readonly ForgotModel: Model<Forgot>,
    @InjectModel(AuthSession.name) private readonly AuthSessionModel: Model<AuthSession>,

    @Inject(forwardRef(() => PerformerService))
    private readonly performerService: PerformerService,
    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
    private readonly mailService: MailerService
  ) {
  }

  /**
   * generate password salt
   * @param byteSize integer
   */
  public generateSalt(byteSize = 16): string {
    return crypto.randomBytes(byteSize).toString('base64');
  }

  public encryptPassword(pw: string, salt: string): string {
    const defaultIterations = 10000;
    const defaultKeyLength = 64;

    return crypto.pbkdf2Sync(pw || '', salt, defaultIterations, defaultKeyLength, 'sha1').toString('base64');
  }

  public async createAuthPassword(data: AuthCreateDto): Promise<AuthDto> {
    const salt = this.generateSalt();
    const newVal = data.value && this.encryptPassword(data.value, salt);

    let auth = await this.AuthModel.findOne({
      type: 'password',
      sourceId: data.sourceId
    });
    if (!auth) {
      auth = new this.AuthModel({
        type: 'password',
        source: data.source,
        sourceId: data.sourceId
      });
    }
    auth.type = 'password';
    auth.salt = salt;
    auth.value = newVal;
    auth.key = data.key;

    await auth.save();
    return AuthDto.fromModel(auth);
  }

  public async updateAuthPassword(data: AuthCreateDto): Promise<void> {
    const user = data.source === 'user'
      ? await this.userService.findById(data.sourceId)
      : await this.performerService.findById(data.sourceId);
    if (!user) {
      throw new EntityNotFoundException();
    }
    await this.createAuthPassword({
      source: data.source,
      sourceId: data.sourceId,
      key: user.email || user?.username,
      value: data.value
    });
  }

  public async updateKey(data: AuthCreateDto) {
    const auths = await this.AuthModel.find({
      source: data.source,
      sourceId: data.sourceId
    });

    await Promise.all(
      auths.map((auth) => {
        // eslint-disable-next-line no-param-reassign
        auth.key = data.key;
        return auth.save();
      })
    );
  }

  public async findBySource(options: FilterQuery<Auth>): Promise<AuthDto | null> {
    const item = await this.AuthModel.findOne(options);
    return AuthDto.fromModel(item);
  }

  public verifyPassword(pw: string, auth: AuthDto): boolean {
    if (!pw || !auth || !auth.salt) {
      return false;
    }
    const encryptPassword = this.encryptPassword(pw, auth.salt);
    return encryptPassword === auth.value;
  }

  public async getSourceFromAuthSession(auth: { source: string, sourceId: ObjectId }): Promise<any> {
    if (auth.source === 'user') {
      const u = await this.userService.findById(auth.sourceId);
      return u;
    }
    if (auth.source === 'performer') {
      const p = await this.performerService.findById(auth.sourceId);
      return p;
    }

    return null;
  }

  public async getForgotByToken(token: string): Promise<ForgotDto> {
    const item = await this.ForgotModel.findOne({ token });
    return ForgotDto.fromModel(item);
  }

  public async removeForgot(id: string | ObjectId): Promise<void> {
    await this.ForgotModel.deleteOne({ _id: id });
  }

  public async forgot(
    auth: AuthDto,
    source: {
      _id: ObjectId;
      email: string;
    }
  ): Promise<boolean> {
    const token = StringHelper.randomString(14);
    await this.ForgotModel.create({
      token,
      source: auth.source,
      sourceId: source._id,
      authId: auth._id,
      createdAt: new Date(),
      updatedAt: new Date()
    });

    const forgotLink = new URL(`auth/password-change?token=${token}`, getConfig('app').baseUrl).href;
    await this.mailService.send({
      subject: 'Recover password',
      to: source.email,
      data: {
        forgotLink
      },
      template: 'forgot'
    });
    return true;
  }

  public async sendVerificationEmail(payload: EmailVerificationPayload): Promise<void> {
    const { source } = payload;
    if (!source.email) throw new EntityNotFoundException();
    const verifications = await this.VerificationModel.find({
      sourceId: source._id,
      value: source.email.toLowerCase()
    });
    const token = StringHelper.randomString(15);
    if (!verifications.length) {
      await this.VerificationModel.create({
        sourceId: source._id,
        sourceType: 'user',
        value: source.email,
        token
      });
      await this.VerificationModel.create({
        sourceId: source._id,
        sourceType: 'performer',
        value: source.email,
        token
      });
    }
    if (verifications.length) {
      const ids = verifications.map((v) => v._id);
      await this.VerificationModel.updateMany({ _id: { $in: ids } }, { $set: { token, updatedAt: new Date() } });
    }
    const verificationLink = new URL(`auth/email-verification?token=${token}`, getConfig('app').baseUrl).href;
    const siteName = SettingService.getValueByKey(SETTING_KEYS.SITE_NAME) || process.env.DOMAIN;
    await this.mailService.send({
      to: source.email,
      subject: 'Verify your email address',
      data: {
        name: 'there',
        verificationLink,
        siteName
      },
      template: 'email-verification'
    });
  }

  public async verifyEmail(token: string): Promise<void> {
    const verifications = await this.VerificationModel.find({
      token
    });
    if (!verifications || !verifications.length) {
      throw new EntityNotFoundException();
    }
    // TODO - rechect me
    await verifications.reduce(async (lp, verification) => {
      await lp;
      verification.set('verified', true);
      verification.set('updatedAt', new Date());
      await verification.save();

      if (verification.sourceType === 'user') {
        await this.userService.updateVerificationStatus(verification.sourceId);
      }
      if (verification.sourceType === 'performer') {
        await this.performerService.updateVerificationStatus(verification.sourceId);
      }

      return Promise.resolve();
    }, Promise.resolve());
  }

  public async updateAuthSession(source: string, sourceId: string | ObjectId, expiresInSeconds = 60 * 60 * 24) {
    const session = await this.AuthSessionModel.findOne({
      sourceId
    });
    const expiryAt = moment().add(expiresInSeconds, 'seconds').toDate();
    if (session) {
      await this.AuthSessionModel.updateOne({
        _id: session._id
      }, {
        $set: {
          expiryAt
        }
      });
      return session.token;
    }

    const token = randomString(15);
    await this.AuthSessionModel.create({
      source,
      sourceId,
      token,
      expiryAt,
      createdAt: new Date()
    });

    return token;
  }

  public async verifySession(token: string) {
    const session = await this.AuthSessionModel.findOne({ token }).lean();
    if (!session || moment().isAfter(new Date(session.expiryAt))) {
      return false;
    }
    return session;
  }
}
