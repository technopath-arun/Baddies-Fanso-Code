import { Expose, Transform, plainToInstance } from 'class-transformer';
import { ObjectId } from 'mongodb';
import { PerformerBlockCountryDto } from 'src/modules/block/dtos';
import { FileDto } from 'src/modules/file';
import { PerformerBankingSettingDto } from './performer-banking-setting.dto';
import { PerformerPaymentGatewaySettingDto } from './performer-payment-gateway-setting.dto';

export class PerformerDto {
  @Expose()
  @Transform(({ obj }) => obj._id)
  _id: ObjectId;

  @Expose()
  name: string;

  @Expose()
  firstName: string;

  @Expose()
  lastName: string;

  @Expose()
  username: string;

  @Expose()
  email: string;

  @Expose()
  phone: string;

  @Expose()
  phoneCode: string; // international code prefix

  @Expose()
  status: string;

  @Expose()
  @Transform(({ obj }) => obj.avatarId)
  avatarId: ObjectId;

  @Expose()
  avatarPath: string;

  @Expose()
  @Transform(({ obj }) => obj.coverId)
  coverId: ObjectId;

  @Expose()
  coverPath: string;

  @Expose()
  @Transform(({ obj }) => obj.idVerificationId)
  idVerificationId: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.documentVerificationId)
  documentVerificationId: ObjectId;

  @Expose()
  @Transform(({ obj }) => obj.welcomeVideoId)
  welcomeVideoId: ObjectId;

  @Expose()
  welcomeVideoPath: string;

  @Expose()
  welcomeVideoName: string;

  @Expose()
  activateWelcomeVideo: boolean;

  @Expose()
  verifiedEmail: boolean;

  @Expose()
  verifiedAccount: boolean;

  @Expose()
  verifiedDocument: boolean;

  @Expose()
  isFeatured: boolean;

  @Expose()
  isFeaturedPerformer: boolean;

  @Expose()
  twitterConnected: boolean;

  @Expose()
  googleConnected: boolean;

  @Expose()
  gender: string;

  @Expose()
  country: string;

  @Expose()
  city: string;

  @Expose()
  state: string;

  @Expose()
  zipcode: string;

  @Expose()
  address: string;

  @Expose()
  languages: string[];

  @Expose()
  @Transform(({ obj }) => obj.categoryIds)
  categoryIds: ObjectId[];

  @Expose()
  height: string;

  @Expose()
  weight: string;

  @Expose()
  bio: string;

  @Expose()
  eyes: string;

  @Expose()
  hair: string;

  @Expose()
  butt: string;

  @Expose()
  ethnicity: string;

  @Expose()
  sexualOrientation: string;

  @Expose()
  isFreeSubscription: boolean;

  @Expose()
  durationFreeSubscriptionDays: number;

  @Expose()
  monthlyPrice: number;

  @Expose()
  yearlyPrice: number;

  @Expose()
  publicChatPrice: number;

  @Expose()
  @Transform(({ obj }) => obj.stats)
  stats: {
    likes: number;
    subscribers: number;
    views: number;
    totalVideos: number;
    totalPhotos: number;
    totalGalleries: number;
    totalProducts: number;
    totalFeeds: number;
    followers: number;
    totalStreamTime: number;
  };

  @Expose()
  score: number;

  @Expose()
  isOnline: boolean;

  @Expose()
  onlineAt: Date;

  @Expose()
  offlineAt: Date;

  @Expose()
  lastStreamingTime: Date;

  @Expose()
  live: boolean;

  @Expose()
  streamingStatus: string;

  @Expose()
  dateOfBirth: Date;

  @Expose()
  bodyType: string;

  @Expose()
  balance: number;

  @Expose()
  createdAt: Date;

  @Expose()
  updatedAt: Date;

  // additional fields
  @Expose()
  avatar: string;

  @Expose()
  cover: string;

  @Expose()
  idVerification: Record<string, any>;

  @Expose()
  documentVerification: Record<string, any>;

  @Expose()
  bankingInformation: Record<string, any>;

  @Expose()
  ccbillSetting: Record<string, any>;

  @Expose()
  paypalSetting: Record<string, any>;

  @Expose()
  blockCountries: Record<string, any>;

  @Expose()
  isBookMarked: boolean;

  @Expose()
  isSubscribed: boolean;

  @Expose()
  isFollowed: boolean;

  @Expose()
  commissionPercentage: number;

  @Expose()
  isPerformer: boolean;

  public static fromModel(model) {
    if (!model) return null;

    const dto = plainToInstance(PerformerDto, typeof model.toObject === 'function' ? model.toObject() : model);
    if (dto.avatarPath) dto.avatar = FileDto.getPublicUrl(dto.avatarPath);
    if (dto.coverPath) dto.cover = FileDto.getPublicUrl(dto.coverPath);
    if (dto.welcomeVideoPath) dto.welcomeVideoPath = FileDto.getPublicUrl(dto.welcomeVideoPath);
    dto.isPerformer = true;
    return dto;
  }

  getName() {
    if (this.name) return this.name;
    return [this.firstName || '', this.lastName || ''].filter((i) => !!i).join(' ') || 'Unknown';
  }

  setIsBookmarked(isBookMarked: boolean) {
    this.isBookMarked = isBookMarked;
  }

  setIsSubscribed(isSubscribed: boolean) {
    this.isSubscribed = isSubscribed;
  }

  setIsFollowed(isFollowed: boolean) {
    this.isFollowed = isFollowed;
  }

  async setWelcomeVideo(file: FileDto) {
    if (!file) return;

    this.welcomeVideoName = file.name;
    this.welcomeVideoPath = await file.getUrl(true);
  }

  async setAvatar(file: FileDto) {
    if (!file) return;

    this.avatarPath = await file.getUrl(true);
  }

  async setCover(file: FileDto) {
    if (!file) return;

    this.coverPath = await file.getUrl(true);
  }

  async setIdVerification(file: FileDto) {
    if (!file) return;

    this.idVerification = {
      _id: file._id,
      url: await file.getUrl(true),
      mimeType: file.mimeType
    };
  }

  async setDocumentVerification(file: FileDto) {
    if (!file) return;

    this.documentVerification = {
      _id: file._id,
      url: await file.getUrl(true),
      mimeType: file.mimeType
    };
  }

  setBlockCountries(blockCountry: PerformerBlockCountryDto) {
    this.blockCountries = {
      countryCodes: blockCountry?.countryCodes || []
    };
  }

  setBankingInformation(bankInfo: PerformerBankingSettingDto) {
    this.bankingInformation = bankInfo;
  }

  setPaypalSetting(paypalSetting: PerformerPaymentGatewaySettingDto) {
    this.paypalSetting = paypalSetting;
  }

  setCCBillSetting(ccbillSetting: PerformerPaymentGatewaySettingDto) {
    this.ccbillSetting = ccbillSetting;
  }

  toResponse(includePrivateInfo = false, isAdmin = false) {
    const publicInfo = {
      _id: this._id,
      name: this.getName(),
      avatar: FileDto.getPublicUrl(this.avatarPath),
      cover: FileDto.getPublicUrl(this.coverPath),
      username: this.username,
      gender: this.gender,
      country: this.country,
      stats: this.stats,
      isOnline: this.isOnline,
      welcomeVideoPath: FileDto.getPublicUrl(this.welcomeVideoPath),
      welcomeVideoName: this.welcomeVideoName,
      activateWelcomeVideo: this.activateWelcomeVideo,
      verifiedAccount: this.verifiedAccount,
      isSubscribed: this.isSubscribed,
      lastStreamingTime: this.lastStreamingTime,
      live: this.live,
      streamingStatus: this.streamingStatus,
      dateOfBirth: this.dateOfBirth,
      isFreeSubscription: this.isFreeSubscription,
      durationFreeSubscriptionDays: this.durationFreeSubscriptionDays,
      monthlyPrice: this.monthlyPrice,
      yearlyPrice: this.yearlyPrice,
      publicChatPrice: this.publicChatPrice,
      height: this.height,
      weight: this.weight,
      hair: this.hair,
      butt: this.butt,
      ethnicity: this.ethnicity,
      bio: this.bio,
      eyes: this.eyes,
      bodyType: this.bodyType,
      sexualOrientation: this.sexualOrientation,
      isPerformer: true,
      isFollowed: this.isFollowed,
      isFeatured: this.isFeatured,
      isFeaturedPerformer: this.isFeaturedPerformer
    };
    const privateInfo = {
      firstName: this.firstName,
      lastName: this.lastName,
      balance: this.balance,
      twitterConnected: this.twitterConnected,
      googleConnected: this.googleConnected,
      verifiedEmail: this.verifiedEmail,
      verifiedDocument: this.verifiedDocument,
      email: this.email,
      phone: this.phone,
      phoneCode: this.phoneCode,
      status: this.status,
      blockCountries: this.blockCountries,
      city: this.city,
      state: this.state,
      zipcode: this.zipcode,
      address: this.address,
      languages: this.languages,
      categoryIds: this.categoryIds,
      idVerificationId: this.idVerificationId,
      idVerification: this.idVerification,
      documentVerificationId: this.documentVerificationId,
      documentVerification: this.documentVerification,
      bankingInformation: this.bankingInformation,
      welcomeVideoId: this.welcomeVideoId,
      paypalSetting: this.paypalSetting,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };

    if (isAdmin) {
      return {
        ...publicInfo,
        ...privateInfo,
        ccbillSetting: this.ccbillSetting,
        commissionPercentage: this.commissionPercentage
      };
    }

    if (!includePrivateInfo) {
      return publicInfo;
    }

    return {
      ...publicInfo,
      ...privateInfo
    } as Record<string, any>;
  }

  toSearchResponse() {
    return {
      _id: this._id,
      name: this.getName(),
      avatar: FileDto.getPublicUrl(this.avatarPath),
      cover: FileDto.getPublicUrl(this.coverPath),
      country: this.country,
      username: this.username,
      gender: this.gender,
      stats: this.stats,
      score: this.score,
      isOnline: this.isOnline,
      isFreeSubscription: this.isFreeSubscription,
      durationFreeSubscriptionDays: this.durationFreeSubscriptionDays,
      verifiedAccount: this.verifiedAccount,
      live: this.live,
      streamingStatus: this.streamingStatus,
      isFollowed: this.isFollowed,
      dateOfBirth: this.dateOfBirth,
      isFeatured: this.isFeatured,
      isFeaturedPerformer: this.isFeaturedPerformer,
      monthlyPrice: this.monthlyPrice,
      yearlyPrice: this.yearlyPrice,
      isPerformer: true
    } as Record<string, any>;
  }

  toPublicResponse() {
    return this.toSearchResponse();
  }

  toPublicDetailsResponse() {
    return {
      _id: this._id,
      name: this.getName(),
      avatar: FileDto.getPublicUrl(this.avatarPath),
      cover: FileDto.getPublicUrl(this.coverPath),
      username: this.username,
      status: this.status,
      gender: this.gender,
      firstName: this.firstName,
      lastName: this.lastName,
      country: this.country,
      city: this.city,
      state: this.state,
      zipcode: this.zipcode,
      address: this.address,
      languages: this.languages,
      categoryIds: this.categoryIds,
      height: this.height,
      weight: this.weight,
      bio: this.bio,
      eyes: this.eyes,
      hair: this.hair,
      butt: this.butt,
      ethnicity: this.ethnicity,
      sexualOrientation: this.sexualOrientation,
      isFreeSubscription: this.isFreeSubscription,
      durationFreeSubscriptionDays: this.durationFreeSubscriptionDays,
      monthlyPrice: this.monthlyPrice,
      yearlyPrice: this.yearlyPrice,
      publicChatPrice: this.publicChatPrice,
      stats: this.stats,
      score: this.score,
      blockCountries: this.blockCountries,
      isOnline: this.isOnline,
      welcomeVideoId: this.welcomeVideoId,
      welcomeVideoPath: FileDto.getPublicUrl(this.welcomeVideoPath),
      activateWelcomeVideo: this.activateWelcomeVideo,
      verifiedAccount: this.verifiedAccount,
      isBookMarked: this.isBookMarked,
      isSubscribed: this.isSubscribed,
      lastStreamingTime: this.lastStreamingTime,
      live: this.live,
      streamingStatus: this.streamingStatus,
      dateOfBirth: this.dateOfBirth,
      bodyType: this.bodyType,
      isFollowed: this.isFollowed,
      isFeatured: this.isFeatured,
      isFeaturedPerformer: this.isFeaturedPerformer,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    } as Record<string, any>;
  }
}
