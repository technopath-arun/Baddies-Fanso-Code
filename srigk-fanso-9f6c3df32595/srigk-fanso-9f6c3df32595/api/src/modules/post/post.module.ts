import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { PostService, CategoryService, PostSearchService } from './services';
import {
  PostController,
  AdminCategoryController,
  AdminPostController
} from './controllers';
import { UserModule } from '../user/user.module';
import { FileModule } from '../file/file.module';
import {
  Post, PostCategory, PostCategorySchema, PostMeta, PostMetaSchema, PostSchema
} from './schemas';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Post.name,
        schema: PostSchema
      },
      {
        name: PostMeta.name,
        schema: PostMetaSchema
      },
      {
        name: PostCategory.name,
        schema: PostCategorySchema
      }
    ]),
    // inject user module because we request guard from auth, need to check and fix dependencies if not needed later
    forwardRef(() => UserModule),
    forwardRef(() => AuthModule),
    forwardRef(() => FileModule)
  ],
  providers: [
    PostService,
    CategoryService,
    PostSearchService
  ],
  controllers: [
    PostController,
    AdminCategoryController,
    AdminPostController
  ],
  exports: [PostService, CategoryService, PostSearchService]
})
export class PostModule { }
