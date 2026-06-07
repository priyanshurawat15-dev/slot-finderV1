import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { VenuesModule } from './venues/venues.module';
import { BookingsModule } from './bookings/bookings.module';
import { TimetableModule } from './timetable/timetable.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [AuthModule, UsersModule, VenuesModule, BookingsModule, TimetableModule, PrismaModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
