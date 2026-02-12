import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { UserModule } from '../user/user.module';
import { AuthService, SocialLoginService } from './services';
import { MailerModule } from '../mailer/mailer.module';
import { AuthGuard, RoleGuard, LoadUser } from './guards';
import { RegisterController } from './controllers/register.controller';
import { LoginController } from './controllers/login.controller';
import { PasswordController } from './controllers/password.controller';
import { AdminPasswordController } from './controllers/admin-password.controller';
import { FileModule } from '../file/file.module';
import { PerformerModule } from '../performer/performer.module';
import { DeleteUserListener } from './listeners';
import {
  Auth,
  AuthSchema,
  AuthSession,
  AuthSessionSchema,
  Forgot,
  ForgotSchema,
  OAuthLogin,
  OAuthLoginSchema,
  Verification,
  VerificationSchema
} from './schemas';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Auth.name,
        schema: AuthSchema
      },
      {
        name: Verification.name,
        schema: VerificationSchema
      },
      {
        name: Forgot.name,
        schema: ForgotSchema
      },
      {
        name: OAuthLogin.name,
        schema: OAuthLoginSchema
      },
      {
        name: AuthSession.name,
        schema: AuthSessionSchema
      }
    ]),
    forwardRef(() => PerformerModule),
    forwardRef(() => UserModule),
    forwardRef(() => MailerModule),
    forwardRef(() => FileModule)
  ],
  providers: [
    AuthService,
    SocialLoginService,
    DeleteUserListener,
    AuthGuard,
    RoleGuard,
    LoadUser
  ],
  controllers: [
    RegisterController,
    LoginController,
    PasswordController,
    AdminPasswordController
  ],
  exports: [
    AuthService,
    AuthGuard,
    RoleGuard,
    LoadUser
  ]
})
export class AuthModule { }
