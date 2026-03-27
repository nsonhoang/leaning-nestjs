import { Module } from '@nestjs/common';
import { UserCatalogueRepository } from './user.catalogue.repository';
import { UserCatalogueService } from './user.catalogue.service';
import { UserCatalogueController } from './user.catalogue.controller';
import { ValidateModule } from 'src/modules/validate/validate.module';

// import { LocalStrategy } from './local.strategy';

@Module({
  imports: [ValidateModule],
  controllers: [UserCatalogueController],
  providers: [UserCatalogueRepository, UserCatalogueService],
  exports: [UserCatalogueService, UserCatalogueRepository],
})
export class UserCatalogueModule {}
