import { Module } from '@nestjs/common';
import { ValidateService } from './validate.service';

// import { LocalStrategy } from './local.strategy';

@Module({
  imports: [],
  controllers: [],
  providers: [ValidateService],
  exports: [ValidateService],
})
export class ValidateModule {}
