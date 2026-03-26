import { Expose, Transform, TransformFnParams } from 'class-transformer';

export class UserCatalogueResponseDto {
  @Expose()
  @Transform(({ value }) => String(value))
  id!: string;

  @Expose()
  name!: string;

  @Expose()
  canonical!: string;

  @Expose()
  publish!: number;

  @Expose()
  @Transform(({ value }: TransformFnParams) =>
    value ? new Date(value as string | number | Date).toISOString() : null,
  )
  createdAt!: Date;

  @Expose()
  @Transform(({ value }: TransformFnParams) =>
    value ? new Date(value as string | number | Date).toISOString() : null,
  )
  updatedAt!: Date;
}
