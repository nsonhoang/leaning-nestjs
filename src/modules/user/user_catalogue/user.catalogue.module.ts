import { Module } from '@nestjs/common';
import { UserCatalogueRepository } from './user.catalogue.repository';
import { UserCatalogueService } from './user.catalogue.service';
import { UserCatalogueController } from './user.catalogue.controller';

// import { LocalStrategy } from './local.strategy';

@Module({
  imports: [],
  controllers: [UserCatalogueController],
  providers: [UserCatalogueRepository, UserCatalogueService],
  exports: [UserCatalogueService, UserCatalogueRepository],
})
export class UserCatalogueModule {}
