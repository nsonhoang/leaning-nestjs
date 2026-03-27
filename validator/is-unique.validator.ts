import { Injectable } from '@nestjs/common';
import {
  registerDecorator,
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationOptions,
} from 'class-validator';
import { PrismaService } from 'src/modules/prisma/prisma.service';

@ValidatorConstraint({ name: 'IsCanonicalUniqueConstraint', async: true })
@Injectable()
export class IsUniqueConstraint implements ValidatorConstraintInterface {
  constructor(private readonly prisma: PrismaService) {}

  async validate(
    value: unknown,
    validationArguments?: ValidationArguments,
  ): Promise<boolean> {
    if (!value) return true; // Nếu không có giá trị, bỏ qua validation

    const [table, field, modeId] =
      (validationArguments?.constraints as [string, string, number | string]) ||
      [];

    if (!table || !field) return false;
    try {
      const where: Record<string, unknown> = {
        [field]: value,
      };
      if (modeId) {
        where.id = { not: modeId };
      }
      const prismaModel = this.prisma as unknown as Record<string, unknown>;
      const model = await prismaModel[table];

      if (!model || typeof model !== 'object') {
        throw new Error(`Model ${table} không tồn tại trong PrismaService`);
      }

      const entity = model as {
        findFirst: (arg0: {
          where: Record<string, unknown>;
        }) => Promise<unknown>;
      };

      if (typeof entity.findFirst !== 'function') {
        throw new Error(`Entity ${table} không tồn tại trong PrismaService`);
      }
      const existing = await entity.findFirst({ where });
      return !existing;
    } catch (error) {
      console.error('KIểm tra unique thất bại:', error);
      return false;
    }
  }

  defaultMessage(args: ValidationArguments): string {
    return 'Giá trị này đã tồn tại';
  }
}

export function IsUnique(
  table: string,
  field: string,
  modeId?: number | string,
  validationOptions?: ValidationOptions,
) {
  return function (object: object, propertyName: string) {
    // Register the unique validator
    registerDecorator({
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      constraints: [table, field, modeId],
      validator: IsUniqueConstraint,
    });
  };
}
