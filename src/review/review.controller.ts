import {
  Body,
  ClassSerializerInterceptor,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBody } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { PaginationDecorator } from 'src/common/decorators/pagination.decorator';
import { Roles } from 'src/common/decorators/role.decorator';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { ICustomRequest } from 'src/common/interfaces/custom-request';
import { JwtAuthGuard } from 'src/JWT/guards/jwt-auth.guard';

import { CreateReviewDto } from './dto/create-review.dto';
import { GetReviewsByTechnicianDto } from './dto/get-review.dto';
import { ReviewPaginationDto } from './dto/review-pagination.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { ReviewService } from './review.service';

@UseInterceptors(ClassSerializerInterceptor)
@Roles(Role.ADMIN, Role.CUSTOMER)
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('reviews')
export class ReviewController {
  constructor(private readonly reviewService: ReviewService) {}

  @Post()
  @ApiBody({ type: CreateReviewDto })
  create(@Body() createReviewDto: CreateReviewDto, @Req() req: ICustomRequest) {
    return this.reviewService.create(createReviewDto, req.user.id);
  }

  @Roles(Role.TECHNICIAN, Role.CUSTOMER)
  @Post('technician')
  @PaginationDecorator()
  findAll(
    @Query() queryWithPagination: ReviewPaginationDto,
    @Body() data: GetReviewsByTechnicianDto,
  ) {
    return this.reviewService.findAll(data, queryWithPagination);
  }

  @Roles(Role.TECHNICIAN, Role.CUSTOMER)
  @Get(':bookingId')
  findOne(@Query('bookingId') bookingId: string) {
    return this.reviewService.findOne(bookingId);
  }

  @Roles(Role.CUSTOMER)
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateReviewDto: UpdateReviewDto) {
    return this.reviewService.update(id, updateReviewDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.reviewService.remove(id);
  }
}
