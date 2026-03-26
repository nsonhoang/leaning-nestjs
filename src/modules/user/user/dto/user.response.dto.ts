import { Expose, Transform, TransformFnParams } from 'class-transformer';

export class UserResponseDto {
  @Expose()
  @Transform(({ value }) => String(value))
  id!: number;

  @Expose()
  name!: string;

  @Expose()
  email!: string;

  @Expose()
  phone!: string;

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
