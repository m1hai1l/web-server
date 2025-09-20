import { DatabaseModule } from './database/database.module';
import { Module, } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UserRepository } from './app.repository';
import { ConfigModule } from '@nestjs/config';


@Module({
    imports: [DatabaseModule,
        ConfigModule.forRoot({
            isGlobal: true,
            envFilePath: '.env',
        }),
    ],
    controllers: [AppController],
    providers: [AppService, UserRepository]
})
export class AppModule { }
