import { Module } from '@nestjs/common';
import { IsUniqueConstraint } from './is-unique.validator';

// import { LocalStrategy } from './local.strategy';

@Module({
  imports: [],
  controllers: [],
  providers: [IsUniqueConstraint],
  exports: [IsUniqueConstraint],
})
export class ValidatorModule {}
