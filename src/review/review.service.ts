import { HttpStatus, Injectable } from '@nestjs/common';
import { BookingStatus, Review } from '@prisma/client';
import { APP_ERRORS } from 'src/constants/errors/app';
import { REVIEW_ERRORS } from 'src/constants/errors/review';
import { Review_SUCCESS } from 'src/constants/success/review';
import { DatabaseService } from 'src/database/database.service';
import { PaginationService } from 'src/utils/pagination';
import { SerializeHttpResponse } from 'src/utils/serializer';

import { CreateReviewDto } from './dto/create-review.dto';
import { GetReviewsByTechnicianDto } from './dto/get-review.dto';
import { ReviewPaginationDto } from './dto/review-pagination.dto';
import { UpdateReviewDto } from './dto/update-review.dto';

@Injectable()
export class ReviewService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly paginationService: PaginationService,
  ) {}

  async create(createReviewDto: CreateReviewDto, userId: string) {
    const { bookingId, ...data } = createReviewDto;
    const booking = await this.databaseService.booking.findUnique({
      where: { id: bookingId },
      include: { review: true, customer: true },
    });

    if (!booking) {
      return SerializeHttpResponse(null, HttpStatus.NOT_FOUND, APP_ERRORS.NOT_FOUND('Booking'));
    }

    if (booking.status !== BookingStatus.COMPLETED) {
      return SerializeHttpResponse(null, HttpStatus.FORBIDDEN, REVIEW_ERRORS.INVALID_STATUS);
    }

    if (booking.customer.userId !== userId) {
      return SerializeHttpResponse(null, HttpStatus.FORBIDDEN, APP_ERRORS.FORBIDDEN);
    }

    if (booking.review !== null) {
      return SerializeHttpResponse(null, HttpStatus.FORBIDDEN, APP_ERRORS.DUPLICATE_ENTRY);
    }

    const review = await this.databaseService.review.create({
      data: {
        ...data,
        technician: { connect: { id: booking.technicianId } },
        booking: { connect: { id: booking.id } },
      },
    });
    return SerializeHttpResponse(review, HttpStatus.CREATED, Review_SUCCESS.CREATED);
  }

  async findAll(data: GetReviewsByTechnicianDto, reviewPaginationDto: ReviewPaginationDto) {
    const { technicianId, include } = data;
    const { data: reviews, ...rest } = await this.paginationService.paginate<'Review', Review>(
      this.databaseService,
      {
        model: 'Review',
        paginationDto: reviewPaginationDto,
        include,
        where: { technicianId },
      },
    );

    return SerializeHttpResponse({ reviews, ...rest }, HttpStatus.OK, Review_SUCCESS.RETRIEVED_ALL);
  }

  async findOne(bookingId: string) {
    const data = await this.databaseService.review.findUnique({
      where: { bookingId },
      include: { technician: { select: { user: { select: { profile: true } } } } },
    });

    return SerializeHttpResponse(data, HttpStatus.OK, Review_SUCCESS.RETRIEVED);
  }

  async update(id: string, updateReviewDto: UpdateReviewDto) {
    const data = await this.databaseService.review.update({ where: { id }, data: updateReviewDto });
    return SerializeHttpResponse(data, HttpStatus.OK, Review_SUCCESS.UPDATED);
  }

  async remove(id: string) {
    const data = this.databaseService.review.delete({ where: { id } });
    return SerializeHttpResponse(data, HttpStatus.OK, Review_SUCCESS.DELETED);
  }
}
