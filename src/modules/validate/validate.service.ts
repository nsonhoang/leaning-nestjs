/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-unsafe-call */

import { Injectable, Logger } from '@nestjs/common';

import { PrismaService } from 'src/modules/prisma/prisma.service';

export interface IValidationContext {
  id?: number;
  [key: string]: unknown;
}

interface IValidateOptions {
  message?: string;
}

interface ICheckValidation {
  type: TCheckType;
  field: string;
  value: TValidationValue;
  model?: keyof PrismaService;
  message?: string;
}

type TCheckType = 'unique';

type TValidationValue = string | number;
@Injectable()
export class ValidateService {
  private readonly serviceLogger = new Logger(ValidateService.name);

  private modelName!: string;
  private initialContext: IValidationContext = {};
  private check: ICheckValidation[] = [];

  constructor(
    protected readonly prismaService: PrismaService, // Inject PrismaService
  ) {}

  model(modelName: string): this {
    this.modelName = modelName;
    this.check = [];
    this.initialContext = {};
    return this;
  }

  context(contextName: IValidationContext): this {
    this.initialContext = contextName;
    return this;
  }

  private setRule(
    type: TCheckType,
    field: string,
    value: TValidationValue,
    options: IValidateOptions = {},
  ): this {
    this.check.push({
      type,
      field,
      value,
      ...options,
    });
    return this;
  }
  //   isUnique(field:string,value:string |number){

  //   }
  unique(field: string, value: TValidationValue, message?: string): this {
    return this.setRule('unique', field, value, { message });
  }

  // exists(field:string,value:TValidationValue,message?:string){
  //   this.setRule("",field,value,{message})
  // }

  private handler: Record<
    TCheckType,
    (checkRule: ICheckValidation) => Promise<void>
  > = {
    unique: this.handlerUnique.bind(this) as (
      checkRule: ICheckValidation,
    ) => Promise<void>,
  };

  async validate() {
    for (const check of this.check) {
      const handle = this.handler[check.type];
      if (!handle)
        throw new Error(`Không tìm thấy hàm validate hợp lệ: ${check.type}`);
      await handle(check);
    }
  }

  private async handlerUnique(check: ICheckValidation) {
    const prismaModel = this.prismaService as unknown as Record<
      string,
      unknown
    >;
    const model = prismaModel[this.modelName];

    if (!model || typeof model !== 'object') {
      throw new Error(`Model không hợp lệ: ${this.modelName}`);
    }

    const where: Record<string, unknown> = {
      [check.field]: check.value,
    };
    const entity = model as {
      findFirst: (arg0: { where: Record<string, unknown> }) => Promise<unknown>;
    };
    if (this.initialContext.id) {
      where.id = { not: this.initialContext.id };
    }
    if (typeof entity.findFirst !== 'function') {
      throw new Error(`Không tìm thấy phương thức hợp lệ`);
    }
    const existing = await entity.findFirst({ where });
    if (existing) {
      throw new Error(
        `Giá trị ${check.value} đã tồn tại trong ${this.modelName}.${check.field}`,
      );
    }
  }
}
