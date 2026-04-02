import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
  BadRequestException,
  Delete,
  Get,
  Patch,
} from '@nestjs/common';

import { StoreRequest } from './dto/store.request';
import { type Request } from 'express';
import { UserCatalogueService } from './user.catalogue.service';
import { BaseController } from 'src/common/bases/base.controller';
import { UpdateRequest } from './dto/update.request';
import { UserCatalogue } from 'generated/prisma/client';
import { UserCatalogueResponseDto } from './dto/user.catologue.response.dto';
import { common } from 'src/config/constant';
import { GuardType, JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { ValidationPipe } from 'src/pipes/validation.pipe';
import { ApiResponse, TApiResponse } from 'src/common/bases/api-response';

import { TResult } from 'src/common/bases/base.service';
import { UpdatePatchRequest } from './dto/update-patch.request.dto';

const GUARD = common.admin;

@Controller('/v1/user-catalogues')
export class UserCatalogueController extends BaseController<
  UserCatalogue,
  UserCatalogueService,
  StoreRequest,
  UpdateRequest,
  UserCatalogueResponseDto
> {
  private readonly controllerLogger = new Logger(UserCatalogueController.name);

  constructor(private readonly userCatalogueService: UserCatalogueService) {
    super(userCatalogueService);
  }

  @UseGuards(JwtAuthGuard)
  @GuardType(GUARD)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async store(
    @Body(new ValidationPipe()) storeRequest: StoreRequest,
  ): Promise<TApiResponse<TResult<UserCatalogue, UserCatalogueResponseDto>>> {
    const response =
      await this.userCatalogueService.save<StoreRequest>(storeRequest);

    return ApiResponse.ok(response, 'Success', HttpStatus.CREATED);
  }

  @UseGuards(JwtAuthGuard)
  @GuardType(GUARD)
  @Put(':id')
  @HttpCode(HttpStatus.OK)
  async update(
    @Body(new ValidationPipe()) updateRequest: UpdateRequest,
    @Param('id') id: string, // ⬅ nhận string
  ): Promise<TApiResponse<TResult<UserCatalogue, UserCatalogueResponseDto>>> {
    const numericId = Number(id);
    if (Number.isNaN(numericId)) {
      throw new BadRequestException('ID không hợp lệ');
    }

    const data: TResult<UserCatalogue, UserCatalogueResponseDto> =
      await this.userCatalogueService.save<UpdateRequest>(
        updateRequest,
        numericId,
      );

    return ApiResponse.ok(data, 'Success', HttpStatus.OK);
  }

  @UseGuards(JwtAuthGuard)
  @GuardType(GUARD)
  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  async updatePatch(
    @Body(new ValidationPipe()) updatePatchRequest: UpdatePatchRequest,
    @Param('id') id: string,
  ): Promise<TApiResponse<UserCatalogueResponseDto>> {
    const numericId = Number(id);
    if (Number.isNaN(numericId)) {
      throw new BadRequestException('ID không hợp lệ');
    }

    const data: TResult<UserCatalogue, UserCatalogueResponseDto> =
      await this.userCatalogueService.save(updatePatchRequest, numericId);

    return ApiResponse.ok(
      data as UserCatalogueResponseDto,
      'Success',
      HttpStatus.OK,
    );
  }
  @UseGuards(JwtAuthGuard)
  @GuardType(GUARD)
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async destroy(
    @Param('id') id: string, // ⬅ nhận string
  ): Promise<ApiResponse> {
    const numericId = Number(id);
    if (Number.isNaN(numericId)) {
      throw new BadRequestException('ID không hợp lệ');
    }

    await this.userCatalogueService.destroy(numericId);

    return ApiResponse.message('Xóa thành công', HttpStatus.OK);
  }

  @UseGuards(JwtAuthGuard)
  @GuardType(GUARD)
  @Get(':id')
  @HttpCode(HttpStatus.OK)
  async show(
    @Param('id') id: string, // ⬅ nhận string
  ): Promise<TApiResponse<UserCatalogueResponseDto>> {
    const numericId = Number(id);
    if (Number.isNaN(numericId)) {
      throw new BadRequestException('ID không hợp lệ');
    }

    const userCatalogue: TResult<UserCatalogue, UserCatalogueResponseDto> =
      await this.userCatalogueService.show(numericId);
    return ApiResponse.ok(
      userCatalogue as UserCatalogueResponseDto,
      'Success',
      HttpStatus.OK,
    );
  }

  @UseGuards(JwtAuthGuard)
  @GuardType(GUARD)
  @Get()
  @HttpCode(HttpStatus.OK)
  async paginate(@Req() request: Request): Promise<TApiResponse<string>> {
    const userCatalogue: TResult<UserCatalogue, UserCatalogueResponseDto> =
      await this.userCatalogueService.paginate(request);
    console.log(
      'UserCatalogueController.paginate - userCatalogue:',
      userCatalogue,
    );
    return ApiResponse.ok(userCatalogue as string, 'Success', HttpStatus.OK);
  }
}
